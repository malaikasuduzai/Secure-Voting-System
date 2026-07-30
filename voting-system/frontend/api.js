// Base URL of the C# ASP.NET Core backend.
// Change this if your backend runs on a different port.
const API_BASE = "http://localhost:5000/api";

const Api = {
  getToken() {
    return localStorage.getItem("token");
  },

  setSession(token, fullName, role, hasVoted) {
    localStorage.setItem("token", token);
    localStorage.setItem("fullName", fullName);
    localStorage.setItem("role", role);
    localStorage.setItem("hasVoted", hasVoted ? "true" : "false");
  },

  clearSession() {
    localStorage.removeItem("token");
    localStorage.removeItem("fullName");
    localStorage.removeItem("role");
    localStorage.removeItem("hasVoted");
  },

  getRole() {
    return localStorage.getItem("role");
  },

  getFullName() {
    return localStorage.getItem("fullName");
  },

  isLoggedIn() {
    return !!this.getToken();
  },

  async request(path, method = "GET", body = null, auth = true) {
    const headers = { "Content-Type": "application/json" };
    if (auth && this.getToken()) {
      headers["Authorization"] = `Bearer ${this.getToken()}`;
    }

    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : null
    });

    let data = null;
    try { data = await res.json(); } catch { /* no body */ }

    if (!res.ok) {
      const message = data?.message || `Request failed (${res.status})`;
      throw new Error(message);
    }
    return data;
  },

  // ---------------- Auth ----------------
  register(payload) {
    return this.request("/auth/register", "POST", payload, false);
  },
  login(payload) {
    return this.request("/auth/login", "POST", payload, false);
  },
  changePassword(payload) {
    return this.request("/auth/change-password", "POST", payload);
  },
  deleteAccount(payload) {
    return this.request("/auth/delete-account", "DELETE", payload);
  },

  // ---------------- Forgot Password (OTP) ----------------
  sendOtp(payload) {
    return this.request("/auth/forgot-password/send-otp", "POST", payload, false);
  },
  verifyOtp(payload) {
    return this.request("/auth/forgot-password/verify-otp", "POST", payload, false);
  },
  resetPassword(payload) {
    return this.request("/auth/forgot-password/reset-password", "POST", payload, false);
  },

  // ---------------- Elections ----------------
  getElections() {
    return this.request("/elections", "GET");
  },
  createElection(payload) {
    return this.request("/elections", "POST", payload);
  },
  deleteElection(id) {
    return this.request(`/elections/${id}`, "DELETE");
  },

  // ---------------- Votes ----------------
  castVote(payload) {
    return this.request("/votes", "POST", payload);
  },
  getVoteStatus(electionId) {
    return this.request(`/votes/status/${electionId}`, "GET");
  },
  getResults(electionId) {
    return this.request(`/votes/results/${electionId}`, "GET");
  },

  // ---------------- Admin ----------------
  getAuditLogs() {
    return this.request("/admin/audit-logs", "GET");
  },
  getVoters() {
    return this.request("/admin/voters", "GET");
  },
  getSummary() {
    return this.request("/admin/summary", "GET");
  }
};