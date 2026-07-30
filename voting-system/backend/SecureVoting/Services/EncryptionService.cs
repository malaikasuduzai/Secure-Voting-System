using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Configuration;

namespace SecureVoting.Services
{
    /// <summary>
    /// Provides AES-256 encryption for vote confidentiality
    /// and SHA-256 hashing for integrity verification (CIA Triad).
    /// </summary>
    public class EncryptionService
    {
        private readonly byte[] _key;
        private readonly byte[] _iv;

        public EncryptionService(IConfiguration config)
        {
            // AES key must be exactly 32 bytes (256-bit), IV must be 16 bytes
            var keyStr = config["Encryption:AesKey"] ?? "SecureVoting12345678901234567890";
            var ivStr  = config["Encryption:AesIV"]  ?? "VotingSystem1234";

            _key = Encoding.UTF8.GetBytes(keyStr.PadRight(32).Substring(0, 32));
            _iv  = Encoding.UTF8.GetBytes(ivStr.PadRight(16).Substring(0, 16));
        }

        /// <summary>Encrypt plaintext using AES-256-CBC (Confidentiality).</summary>
        public string Encrypt(string plainText)
        {
            using var aes = Aes.Create();
            aes.Key  = _key;
            aes.IV   = _iv;
            aes.Mode = CipherMode.CBC;
            aes.Padding = PaddingMode.PKCS7;

            using var encryptor  = aes.CreateEncryptor();
            var plainBytes  = Encoding.UTF8.GetBytes(plainText);
            var cipherBytes = encryptor.TransformFinalBlock(plainBytes, 0, plainBytes.Length);
            return Convert.ToBase64String(cipherBytes);
        }

        /// <summary>Decrypt AES-256-CBC ciphertext.</summary>
        public string Decrypt(string cipherText)
        {
            using var aes = Aes.Create();
            aes.Key  = _key;
            aes.IV   = _iv;
            aes.Mode = CipherMode.CBC;
            aes.Padding = PaddingMode.PKCS7;

            using var decryptor  = aes.CreateDecryptor();
            var cipherBytes = Convert.FromBase64String(cipherText);
            var plainBytes  = decryptor.TransformFinalBlock(cipherBytes, 0, cipherBytes.Length);
            return Encoding.UTF8.GetString(plainBytes);
        }

        /// <summary>Compute SHA-256 hash for vote integrity (Integrity pillar of CIA).</summary>
        public string ComputeHash(string input)
        {
            var bytes = Encoding.UTF8.GetBytes(input);
            var hash  = SHA256.HashData(bytes);
            return Convert.ToHexString(hash).ToLower();
        }
    }
}