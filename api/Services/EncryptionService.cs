namespace DevCommand.Api.Services;

public class EncryptionService
{
    private readonly string _keyFilePath;

    public EncryptionService(string keyFilePath)
    {
        _keyFilePath = keyFilePath;
    }

    public string GetKey()
    {
        // Ensure directory exists
        var dir = Path.GetDirectoryName(_keyFilePath);
        if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
        {
            Directory.CreateDirectory(dir);
        }

        // If key file exists, read it
        if (File.Exists(_keyFilePath))
        {
            return File.ReadAllText(_keyFilePath).Trim();
        }

        // Otherwise generate a random 32-char key and save it
        var key = GenerateKey(32);
        File.WriteAllText(_keyFilePath, key);
        return key;
    }

    private static string GenerateKey(int length)
    {
        const string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";
        var random = new Random();
        return new string(Enumerable.Repeat(chars, length)
            .Select(s => s[random.Next(s.Length)]).ToArray());
    }
}
