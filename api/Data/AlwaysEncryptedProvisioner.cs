using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using Microsoft.Data.SqlClient;

namespace DevCommand.Api.Data;

public static class AlwaysEncryptedProvisioner
{
    private const string CmkName = "CMK_DevCommand";
    private const string CekName = "CEK_DevCommand";
    private const string KeyStoreProvider = "MSSQL_CERTIFICATE_STORE";
    private const string KeyAlgorithm = "RSA_OAEP";

    public static async Task EnsureKeysAsync(string connectionString, ILogger logger)
    {
        using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync();

        var (exists, keyPath) = await ColumnMasterKeyExistsAsync(connection);
        if (exists)
        {
            await EnsureColumnEncryptionKeyAsync(connection, keyPath);
            return;
        }

        var thumbprint = EnsureCertificate();
        keyPath = $"CurrentUser/My/{thumbprint}";

        var cmkSql = $"""
            CREATE COLUMN MASTER KEY {CmkName}
            WITH (
                KEY_STORE_PROVIDER_NAME = '{KeyStoreProvider}',
                KEY_PATH = '{keyPath}'
            );
            """;
        await using (var cmd = new SqlCommand(cmkSql, connection))
        {
            await cmd.ExecuteNonQueryAsync();
        }
        logger.LogInformation("Provisioned Always Encrypted column master key {Cmk} at {Path}", CmkName, keyPath);

        await EnsureColumnEncryptionKeyAsync(connection, keyPath);
    }

    private static async Task<(bool Exists, string KeyPath)> ColumnMasterKeyExistsAsync(SqlConnection connection)
    {
        const string sql = """
            SELECT TOP 1 key_path
            FROM sys.column_master_keys
            WHERE name = @name;
            """;
        await using var cmd = new SqlCommand(sql, connection);
        cmd.Parameters.AddWithValue("@name", CmkName);
        var result = await cmd.ExecuteScalarAsync();
        if (result == null || result == DBNull.Value)
            return (false, "");
        return (true, (string)result);
    }

    private static async Task EnsureColumnEncryptionKeyAsync(SqlConnection connection, string keyPath)
    {
        const string existsSql = """
            SELECT COUNT(1)
            FROM sys.column_encryption_keys
            WHERE name = @name;
            """;
        await using (var cmd = new SqlCommand(existsSql, connection))
        {
            cmd.Parameters.AddWithValue("@name", CekName);
            var count = (int)(await cmd.ExecuteScalarAsync() ?? 0);
            if (count > 0) return;
        }

        var cek = new byte[32];
        using (var rng = RandomNumberGenerator.Create())
        {
            rng.GetBytes(cek);
        }

        var provider = new SqlColumnEncryptionCertificateStoreProvider();
        var encryptedCek = provider.EncryptColumnEncryptionKey(keyPath, KeyAlgorithm, cek);
        var hex = "0x" + BitConverter.ToString(encryptedCek).Replace("-", "");

        var cekSql = $"""
            CREATE COLUMN ENCRYPTION KEY {CekName}
            WITH VALUES (
                COLUMN_MASTER_KEY = {CmkName},
                ALGORITHM = '{KeyAlgorithm}',
                ENCRYPTED_VALUE = {hex}
            );
            """;
        await using (var cmd = new SqlCommand(cekSql, connection))
        {
            await cmd.ExecuteNonQueryAsync();
        }
    }

    private static string EnsureCertificate()
    {
        using var store = new X509Store(StoreName.My, StoreLocation.CurrentUser, OpenFlags.ReadWrite);
        foreach (var existing in store.Certificates)
        {
            if (existing.SubjectName.Name != null && existing.SubjectName.Name.Contains("CN=DevCommand CMK", StringComparison.OrdinalIgnoreCase))
            {
                return existing.Thumbprint;
            }
        }

        using var rsa = RSA.Create(2048);
        var request = new CertificateRequest("CN=DevCommand CMK", rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        var cert2 = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1), DateTimeOffset.UtcNow.AddYears(10));
        var cert = new X509Certificate2(cert2.Export(X509ContentType.Pfx), (string?)null, X509KeyStorageFlags.PersistKeySet | X509KeyStorageFlags.UserKeySet);
        store.Add(cert);
        return cert.Thumbprint;
    }
}
