namespace SecureVoting.Models
{
    public class Vote
    {
        public int VoteId { get; set; }
        public int ElectionId { get; set; }
        public int UserId { get; set; }              // used only to enforce one-vote rule
        public string EncryptedChoice { get; set; } = string.Empty; // AES-encrypted candidate_id
        public string VoteHash { get; set; } = string.Empty;         // SHA-256 integrity hash
        public DateTime CastAt { get; set; } = DateTime.UtcNow;
    }
}
