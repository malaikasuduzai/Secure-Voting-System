namespace SecureVoting.Models
{
    public class Candidate
    {
        public int CandidateId { get; set; }
        public int ElectionId { get; set; }
        public string CandidateName { get; set; } = string.Empty;
        public string? Party { get; set; }
        public string? Bio { get; set; }
    }
}
