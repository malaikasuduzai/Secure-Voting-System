namespace SecureVoting.Models
{
    public class Election
    {
        public int ElectionId { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public DateTime StartDate { get; set; }
        public DateTime EndDate { get; set; }
        public string Status { get; set; } = "Upcoming"; // Upcoming, Active, Closed
        public int CreatedBy { get; set; }

        public List<Candidate> Candidates { get; set; } = new();
    }
}
