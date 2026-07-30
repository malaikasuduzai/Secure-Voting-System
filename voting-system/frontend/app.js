// ---------------- Simple Router & View Renderer ----------------
const appEl = document.getElementById("app");
const navEl = document.getElementById("navLinks");

function navigate(route) {
  if (window.location.hash === route) {
    router(); // force re-render if already on same hash
  } else {
    window.location.hash = route;
  }
}

function renderNav() {
  navEl.innerHTML = "";
  if (Api.isLoggedIn()) {
    const role = Api.getRole();
    const name = Api.getFullName();

    if (role === "Voter") {
      addNavLink("Elections", "#/elections");
    }
    if (role === "Admin") {
      addNavLink("Dashboard", "#/admin");
      addNavLink("Elections", "#/elections");
      addNavLink("Voters", "#/admin/voters");
      addNavLink("Audit Logs", "#/admin/logs");
    }

    const userSpan = document.createElement("span");
    userSpan.textContent = `👤 ${name} (${role})`;
    navEl.appendChild(userSpan);

    addNavLink("🔑 Change Password", "#/change-password");
    addNavLink("⚙️ Account Settings", "#/account-settings");

    const logoutBtn = document.createElement("button");
    logoutBtn.textContent = "Logout";
    logoutBtn.onclick = () => {
      Api.clearSession();
      navigate("#/login");
    };
    navEl.appendChild(logoutBtn);
  } else {
    addNavLink("Login", "#/login");
    addNavLink("Register", "#/register");
  }
}

function addNavLink(label, route) {
  const btn = document.createElement("button");
  btn.textContent = label;
  btn.onclick = () => navigate(route);
  navEl.appendChild(btn);
}

function alertBox(message, type = "error") {
  return `<div class="alert alert-${type === "error" ? "error" : "success"}">${escapeHtml(message)}</div>`;
}

function escapeHtml(str) {
  if (!str) return "";
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function loading() {
  return `<div class="card" style="text-align:center; padding:2rem;">
    <div class="spinner"></div><p class="muted">Loading...</p>
  </div>`;
}

// ---------------- Route Handling ----------------
async function router() {
  renderNav();
  const hash = window.location.hash || "#/login";

  if (!Api.isLoggedIn() && !["#/login", "#/register", "#/forgot-password"].includes(hash)) {
    navigate("#/login");
    return;
  }

  if (Api.isLoggedIn() && ["#/login", "#/register"].includes(hash)) {
    navigate(Api.getRole() === "Admin" ? "#/admin" : "#/elections");
    return;
  }

  switch (true) {
    case hash === "#/login":
      renderLogin();
      break;
    case hash === "#/register":
      renderRegister();
      break;
    case hash === "#/elections":
      await renderElections();
      break;
    case hash.startsWith("#/vote/"):
      await renderVote(hash.split("/")[2]);
      break;
    case hash.startsWith("#/results/"):
      await renderResults(hash.split("/")[2]);
      break;
    case hash === "#/admin":
      if (Api.getRole() !== "Admin") { navigate("#/elections"); return; }
      await renderAdminDashboard();
      break;
    case hash === "#/admin/logs":
      if (Api.getRole() !== "Admin") { navigate("#/elections"); return; }
      await renderAuditLogs();
      break;
    case hash === "#/admin/voters":
      if (Api.getRole() !== "Admin") { navigate("#/elections"); return; }
      await renderVoters();
      break;
    case hash === "#/admin/new-election":
      if (Api.getRole() !== "Admin") { navigate("#/elections"); return; }
      renderNewElection();
      break;
    case hash === "#/change-password":
      renderChangePassword();
      break;
    case hash === "#/account-settings":
      renderAccountSettings();
      break;
    case hash === "#/forgot-password":
      renderForgotPassword();
      break;
    default:
      navigate(Api.isLoggedIn() ? (Api.getRole() === "Admin" ? "#/admin" : "#/elections") : "#/login");
  }
}

window.addEventListener("hashchange", router);
window.addEventListener("DOMContentLoaded", router);

// ================================================================
// AUTH VIEWS
// ================================================================
function renderLogin() {
  appEl.innerHTML = `
    <div class="card" style="max-width:420px; margin: 2rem auto;">
      <div style="text-align:center; margin-bottom:1.5rem;">
        <div style="font-size:3rem;">🗳️</div>
        <h2 style="margin:0.5rem 0;">Welcome Back</h2>
        <p class="muted">Sign in to access the voting system</p>
      </div>
      <div id="msg"></div>
      <form id="loginForm">
        <label>Email Address</label>
        <input type="email" name="email" placeholder="you@example.com" required />
        <label>Password</label>
        <input type="password" name="password" placeholder="Enter your password" required />
        <button class="btn" type="submit" id="loginBtn">🔐 Secure Login</button>
      </form>
      <p class="muted" style="text-align:center; margin-top:1rem;">
        Don't have an account? <a href="#/register">Register here</a>
      </p>
      <p class="muted" style="text-align:center; margin-top:0.4rem;">
        Forgot your password? <a href="#/forgot-password" style="color:var(--accent);">Reset it here</a>
      </p>
      <div style="margin-top:1.5rem; padding:1rem; background:var(--bg); border-radius:8px; font-size:0.8rem;">
        <strong>🔒 Security Info:</strong><br/>
        Your credentials are protected with BCrypt hashing and AES-256 encryption.
        Sessions use JWT tokens with 60-minute expiry.
      </div>
    </div>
  `;

  document.getElementById("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("loginBtn");
    btn.disabled = true;
    btn.textContent = "Authenticating...";
    const form = new FormData(e.target);
    const payload = { email: form.get("email"), password: form.get("password") };

    try {
      const res = await Api.login(payload);
      Api.setSession(res.token, res.fullName, res.role, res.hasVoted);
      document.getElementById("msg").innerHTML = alertBox("Login successful! Redirecting...", "success");
      setTimeout(() => navigate(res.role === "Admin" ? "#/admin" : "#/elections"), 600);
    } catch (err) {
      document.getElementById("msg").innerHTML = alertBox(err.message);
      btn.disabled = false;
      btn.textContent = "🔐 Secure Login";
    }
  });
}

function renderRegister() {
  appEl.innerHTML = `
    <div class="card" style="max-width:420px; margin: 2rem auto;">
      <div style="text-align:center; margin-bottom:1.5rem;">
        <div style="font-size:3rem;">📋</div>
        <h2 style="margin:0.5rem 0;">Voter Registration</h2>
        <p class="muted">Create your secure voting account</p>
      </div>
      <div id="msg"></div>
      <form id="regForm">
        <label>Full Name</label>
        <input type="text" name="fullName" placeholder="Ali Hassan" required />
        <label>Email Address</label>
        <input type="email" name="email" placeholder="you@example.com" required />
        <label>Password <span class="muted">(min 8 characters)</span></label>
        <input type="password" name="password" minlength="8" placeholder="Create a strong password" required />
        <label>Confirm Password</label>
        <input type="password" name="confirmPassword" minlength="8" placeholder="Repeat your password" required />
        <button class="btn" type="submit" id="regBtn">✅ Register Voter</button>
      </form>
      <p class="muted" style="text-align:center; margin-top:1rem;">
        Already have an account? <a href="#/login">Login here</a>
      </p>
    </div>
  `;

  document.getElementById("regForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const password = form.get("password");
    const confirm = form.get("confirmPassword");

    if (password !== confirm) {
      document.getElementById("msg").innerHTML = alertBox("Passwords do not match.");
      return;
    }

    const btn = document.getElementById("regBtn");
    btn.disabled = true;
    btn.textContent = "Registering...";

    const payload = {
      fullName: form.get("fullName"),
      email: form.get("email"),
      password
    };

    try {
      await Api.register(payload);
      document.getElementById("msg").innerHTML = alertBox("Registration successful! Redirecting to login...", "success");
      setTimeout(() => navigate("#/login"), 1500);
    } catch (err) {
      document.getElementById("msg").innerHTML = alertBox(err.message);
      btn.disabled = false;
      btn.textContent = "✅ Register Voter";
    }
  });
}

// ================================================================
// VOTER VIEWS
// ================================================================
async function renderElections() {
  const isAdmin = Api.getRole() === "Admin";
  appEl.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom:1rem;">
      <h2 style="margin:0;">🗳️ Elections</h2>
      ${isAdmin ? `<button class="btn" id="newElectionBtn">+ New Election</button>` : ""}
    </div>
    <div id="content">${loading()}</div>
  `;

  if (isAdmin) {
    document.getElementById("newElectionBtn").onclick = () => navigate("#/admin/new-election");
  }

  const content = document.getElementById("content");
  try {
    const elections = await Api.getElections();
    if (elections.length === 0) {
      content.innerHTML = `
        <div class="card" style="text-align:center; padding:2rem;">
          <div style="font-size:3rem;">📭</div>
          <h3>No Elections Available</h3>
          <p class="muted">There are no elections scheduled yet.</p>
          ${isAdmin ? `<button class="btn" onclick="navigate('#/admin/new-election')">+ Create First Election</button>` : ""}
        </div>`;
      return;
    }

    const active = elections.filter(e => e.status === "Active");
    const upcoming = elections.filter(e => e.status === "Upcoming");
    const closed = elections.filter(e => e.status === "Closed");

    let html = "";
    if (active.length) html += `<h3>🟢 Active Elections</h3>${active.map(renderElectionCard).join("")}`;
    if (upcoming.length) html += `<h3>🔵 Upcoming Elections</h3>${upcoming.map(renderElectionCard).join("")}`;
    if (closed.length) html += `<h3>⚫ Closed Elections</h3>${closed.map(renderElectionCard).join("")}`;
    content.innerHTML = html;

    elections.forEach(e => {
      const voteBtn = document.getElementById(`vote-${e.electionId}`);
      if (voteBtn) voteBtn.onclick = () => navigate(`#/vote/${e.electionId}`);

      const resultsBtn = document.getElementById(`results-${e.electionId}`);
      if (resultsBtn) resultsBtn.onclick = () => navigate(`#/results/${e.electionId}`);

      const delBtn = document.getElementById(`delete-${e.electionId}`);
      if (delBtn) delBtn.onclick = async () => {
        if (confirm(`Delete election "${e.title}"? This cannot be undone.`)) {
          try {
            await Api.deleteElection(e.electionId);
            await renderElections();
          } catch (err) {
            alert("Error: " + err.message);
          }
        }
      };
    });
  } catch (err) {
    content.innerHTML = alertBox(err.message);
  }
}

function renderElectionCard(e) {
  const role = Api.getRole();
  const start = new Date(e.startDate).toLocaleString();
  const end = new Date(e.endDate).toLocaleString();

  let actions = "";
  if (role === "Voter") {
    if (e.status === "Active") {
      actions += `<button class="btn" id="vote-${e.electionId}">🗳️ Cast Vote</button> `;
    }
    if (e.status === "Closed" || e.status === "Active") {
      actions += `<button class="btn btn-secondary" id="results-${e.electionId}">📊 View Results</button>`;
    }
    if (e.status === "Upcoming") {
      actions += `<span class="muted" style="font-size:0.85rem;">Voting opens soon</span>`;
    }
  } else if (role === "Admin") {
    actions += `<button class="btn btn-secondary" id="results-${e.electionId}">📊 Results</button> `;
    actions += `<button class="btn btn-danger" id="delete-${e.electionId}">🗑️ Delete</button>`;
  }

  const candidateNames = e.candidates && e.candidates.length
    ? e.candidates.map(c => `<span class="tag">${escapeHtml(c.candidateName)}</span>`).join(" ")
    : "";

  return `
    <div class="election-card">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:0.5rem;">
        <div>
          <h3 style="margin:0 0 0.3rem;">${escapeHtml(e.title)}
            <span class="election-status status-${e.status}">${e.status}</span>
          </h3>
          <p class="muted" style="margin:0.2rem 0;">${escapeHtml(e.description || "")}</p>
          <p class="muted" style="margin:0.2rem 0; font-size:0.82rem;">
            📅 ${start} &nbsp;→&nbsp; ${end}
          </p>
          <p style="margin:0.4rem 0; font-size:0.85rem;">
            <strong>${e.candidates ? e.candidates.length : 0} Candidates:</strong> ${candidateNames}
          </p>
        </div>
      </div>
      <div style="margin-top:0.8rem; display:flex; gap:0.5rem; flex-wrap:wrap;">${actions}</div>
    </div>
  `;
}

async function renderVote(electionId) {
  appEl.innerHTML = `<h2>🗳️ Cast Your Vote</h2><div id="content">${loading()}</div>`;
  const content = document.getElementById("content");

  try {
    const elections = await Api.getElections();
    const election = elections.find(e => String(e.electionId) === String(electionId));
    if (!election) {
      content.innerHTML = alertBox("Election not found.");
      return;
    }

    if (election.status !== "Active") {
      content.innerHTML = `
        ${alertBox(`This election is currently ${election.status} and not accepting votes.`)}
        <button class="btn btn-secondary" onclick="navigate('#/elections')">← Back to Elections</button>
      `;
      return;
    }

    let alreadyVoted = false;
    try {
      const status = await Api.getVoteStatus(electionId);
      alreadyVoted = status.hasVoted;
    } catch (err) {
      // if endpoint fails, fallback gracefully
    }

    if (alreadyVoted) {
      content.innerHTML = `
        <div class="card" style="text-align:center;">
          <div style="font-size:3rem;">✅</div>
          <h3>Vote Already Cast</h3>
          <p class="muted">You have already voted in <strong>${escapeHtml(election.title)}</strong>.</p>
          <p class="muted">Your vote has been securely recorded and encrypted.</p>
          <button class="btn btn-secondary" onclick="navigate('#/elections')">← Back to Elections</button>
          <button class="btn" onclick="navigate('#/results/${electionId}')">📊 View Live Results</button>
        </div>`;
      return;
    }

    content.innerHTML = `
      <div class="card">
        <h3>${escapeHtml(election.title)}</h3>
        <p class="muted">${escapeHtml(election.description || "")}</p>
        <div style="background:var(--bg); padding:0.8rem; border-radius:6px; margin-bottom:1rem; font-size:0.85rem;">
          🔒 Your vote is <strong>encrypted with AES-256</strong> before storage. Only tallies are revealed — individual votes remain confidential.
        </div>
        <div id="msg"></div>
        <form id="voteForm">
          <h4>Select a Candidate:</h4>
          ${election.candidates.map(c => `
            <label class="candidate-option">
              <input type="radio" name="candidateId" value="${c.candidateId}" required />
              <span style="flex:1;">
                <strong>${escapeHtml(c.candidateName)}</strong>
                ${c.party ? `<span class="tag">${escapeHtml(c.party)}</span>` : ""}
                ${c.bio ? `<br/><span class="muted" style="font-size:0.85rem;">${escapeHtml(c.bio)}</span>` : ""}
              </span>
            </label>
          `).join("")}
          <div style="display:flex; gap:0.8rem; margin-top:1rem; flex-wrap:wrap;">
            <button class="btn" type="submit" id="voteBtn">🗳️ Submit Vote Securely</button>
            <button type="button" class="btn btn-secondary" onclick="navigate('#/elections')">← Cancel</button>
          </div>
        </form>
      </div>
    `;

    document.getElementById("voteForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const candidateId = parseInt(new FormData(e.target).get("candidateId"));
      const selectedCandidate = election.candidates.find(c => c.candidateId === candidateId);
      const name = selectedCandidate ? selectedCandidate.candidateName : "selected candidate";

      if (!confirm(`Confirm vote for "${name}"?\n\nThis action is final and cannot be changed.`)) return;

      const btn = document.getElementById("voteBtn");
      btn.disabled = true;
      btn.textContent = "Submitting...";

      try {
        await Api.castVote({ electionId: parseInt(electionId), candidateId });
        content.innerHTML = `
          <div class="card" style="text-align:center; padding:2rem;">
            <div style="font-size:4rem;">✅</div>
            <h3 style="color:var(--accent);">Vote Submitted Successfully!</h3>
            <p>Your vote for <strong>${escapeHtml(name)}</strong> has been securely recorded.</p>
            <p class="muted" style="font-size:0.85rem;">Encrypted with AES-256 · Digitally signed · Audit logged</p>
            <div style="display:flex; gap:0.8rem; justify-content:center; margin-top:1rem; flex-wrap:wrap;">
              <button class="btn btn-secondary" onclick="navigate('#/elections')">← Back to Elections</button>
              <button class="btn" onclick="navigate('#/results/${electionId}')">📊 View Results</button>
            </div>
          </div>`;
      } catch (err) {
        document.getElementById("msg").innerHTML = alertBox(err.message);
        btn.disabled = false;
        btn.textContent = "🗳️ Submit Vote Securely";
      }
    });
  } catch (err) {
    content.innerHTML = alertBox(err.message);
  }
}

async function renderResults(electionId) {
  appEl.innerHTML = `<h2>📊 Election Results</h2><div id="content">${loading()}</div>`;
  const content = document.getElementById("content");

  try {
    const data = await Api.getResults(electionId);
    const totalVotes = data.totalVotes || 0;
    const maxVotes = Math.max(1, ...data.results.map(r => r.voteCount));

    const sorted = [...data.results].sort((a, b) => b.voteCount - a.voteCount);
    const winner = sorted[0];

    content.innerHTML = `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
          <h3 style="margin:0;">${escapeHtml(data.title)}
            <span class="election-status status-${data.status}">${data.status}</span>
          </h3>
          <span class="muted">Total Votes: <strong>${totalVotes}</strong></span>
        </div>

        ${data.status === "Closed" && winner && winner.voteCount > 0 ? `
          <div style="background:linear-gradient(135deg, var(--navy), var(--muted)); color:white; border-radius:8px; padding:1rem; margin:1rem 0; text-align:center;">
            🏆 <strong>Winner: ${escapeHtml(winner.candidateName)}</strong>
            ${winner.party ? `<span style="opacity:0.8;"> (${escapeHtml(winner.party)})</span>` : ""}
            — ${winner.voteCount} vote(s) (${totalVotes > 0 ? ((winner.voteCount / totalVotes) * 100).toFixed(1) : 0}%)
          </div>` : ""}

        <div style="margin-top:1rem;">
          ${sorted.map((r, i) => {
            const pct = totalVotes > 0 ? ((r.voteCount / totalVotes) * 100).toFixed(1) : 0;
            const barWidth = totalVotes > 0 ? ((r.voteCount / maxVotes) * 100).toFixed(1) : 0;
            const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i+1}.`;
            return `
              <div style="margin-bottom:1.2rem;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span>${medal} <strong>${escapeHtml(r.candidateName)}</strong>
                    ${r.party ? `<span class="tag">${escapeHtml(r.party)}</span>` : ""}
                  </span>
                  <span class="muted">${r.voteCount} vote(s) (${pct}%)</span>
                </div>
                <div class="result-bar-bg" style="margin-top:0.4rem;">
                  <div class="result-bar-fill" style="width:${barWidth}%; transition: width 0.8s ease;"></div>
                </div>
              </div>`;
          }).join("")}
        </div>
      </div>
      <button class="btn btn-secondary" onclick="navigate('#/elections')">← Back to Elections</button>
    `;
  } catch (err) {
    content.innerHTML = alertBox(err.message);
  }
}

// ================================================================
// ADMIN VIEWS
// ================================================================
async function renderAdminDashboard() {
  appEl.innerHTML = `<h2>⚙️ Admin Dashboard</h2><div id="content">${loading()}</div>`;
  const content = document.getElementById("content");

  try {
    const summary = await Api.getSummary();
    content.innerHTML = `
      <div class="summary-grid">
        <div class="summary-stat">
          <div class="value">${summary.totalVoters}</div>
          <div class="label">Registered Voters</div>
        </div>
        <div class="summary-stat">
          <div class="value">${summary.votedCount}</div>
          <div class="label">Votes Cast</div>
        </div>
        <div class="summary-stat">
          <div class="value">${summary.turnoutPercent}%</div>
          <div class="label">Voter Turnout</div>
        </div>
        <div class="summary-stat">
          <div class="value">${summary.activeElections}</div>
          <div class="label">Active Elections</div>
        </div>
        <div class="summary-stat">
          <div class="value">${summary.totalElections}</div>
          <div class="label">Total Elections</div>
        </div>
      </div>

      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:1rem; margin-bottom:1.5rem;">
        <div class="card" style="text-align:center; cursor:pointer;" onclick="navigate('#/admin/new-election')">
          <div style="font-size:2rem;">➕</div>
          <strong>Create Election</strong>
          <p class="muted" style="font-size:0.82rem; margin:0.3rem 0;">Set up a new vote</p>
        </div>
        <div class="card" style="text-align:center; cursor:pointer;" onclick="navigate('#/elections')">
          <div style="font-size:2rem;">🗳️</div>
          <strong>Manage Elections</strong>
          <p class="muted" style="font-size:0.82rem; margin:0.3rem 0;">View & delete elections</p>
        </div>
        <div class="card" style="text-align:center; cursor:pointer;" onclick="navigate('#/admin/voters')">
          <div style="font-size:2rem;">👥</div>
          <strong>Voter Registry</strong>
          <p class="muted" style="font-size:0.82rem; margin:0.3rem 0;">View registered voters</p>
        </div>
        <div class="card" style="text-align:center; cursor:pointer;" onclick="navigate('#/admin/logs')">
          <div style="font-size:2rem;">📋</div>
          <strong>Audit Logs</strong>
          <p class="muted" style="font-size:0.82rem; margin:0.3rem 0;">Forensic activity trail</p>
        </div>
      </div>

      <div class="card">
        <h3>🔒 Security Status</h3>
        <table>
          <tbody>
            <tr><td>🔐 Password Hashing</td><td><span style="color:var(--accent); font-weight:bold;">✅ BCrypt Active</span></td></tr>
            <tr><td>🔒 Vote Encryption</td><td><span style="color:var(--accent); font-weight:bold;">✅ AES-256 Active</span></td></tr>
            <tr><td>🎫 Session Tokens</td><td><span style="color:var(--accent); font-weight:bold;">✅ JWT (60min expiry)</span></td></tr>
            <tr><td>📋 Audit Logging</td><td><span style="color:var(--accent); font-weight:bold;">✅ All Actions Logged</span></td></tr>
            <tr><td>🛡️ Access Control</td><td><span style="color:var(--accent); font-weight:bold;">✅ Role-Based (RBAC)</span></td></tr>
            <tr><td>🌐 CORS Policy</td><td><span style="color:var(--accent); font-weight:bold;">✅ Configured</span></td></tr>
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    content.innerHTML = alertBox(err.message);
  }
}

function renderNewElection() {
  appEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:1rem; margin-bottom:1rem;">
      <button class="btn btn-secondary" onclick="navigate('#/elections')">←</button>
      <h2 style="margin:0;">➕ Create New Election</h2>
    </div>
    <div class="card">
      <div id="msg"></div>
      <form id="electionForm" style="max-width:600px;">
        <label>Election Title</label>
        <input type="text" name="title" placeholder="e.g. Student Union President 2025" required />

        <label>Description</label>
        <textarea name="description" rows="3" placeholder="Brief description of this election..."></textarea>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <div>
            <label>Start Date/Time</label>
            <input type="datetime-local" name="startDate" required />
          </div>
          <div>
            <label>End Date/Time</label>
            <input type="datetime-local" name="endDate" required />
          </div>
        </div>

        <h3>Candidates <span class="muted" style="font-size:0.85rem;">(minimum 2)</span></h3>
        <div id="candidatesContainer"></div>
        <button type="button" class="btn btn-secondary" id="addCandidateBtn">+ Add Candidate</button>

        <div style="display:flex; gap:0.8rem; margin-top:1.5rem; flex-wrap:wrap;">
          <button class="btn" type="submit" id="createBtn">✅ Create Election</button>
          <button type="button" class="btn btn-secondary" onclick="navigate('#/elections')">Cancel</button>
        </div>
      </form>
    </div>
  `;

  const container = document.getElementById("candidatesContainer");
  let candCount = 0;

  function addCandidateRow() {
    candCount++;
    const row = document.createElement("div");
    row.className = "card";
    row.style.cssText = "padding:0.8rem; margin-bottom:0.8rem;";
    row.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
        <strong>Candidate ${candCount}</strong>
        ${candCount > 2 ? `<button type="button" class="btn btn-danger" style="padding:0.2rem 0.6rem; font-size:0.8rem;" onclick="this.closest('.card').remove()">Remove</button>` : ""}
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
        <div>
          <label>Name *</label>
          <input type="text" class="cand-name" placeholder="Full name" required />
        </div>
        <div>
          <label>Party / Affiliation</label>
          <input type="text" class="cand-party" placeholder="Optional" />
        </div>
      </div>
      <label style="margin-top:0.5rem;">Bio / Tagline</label>
      <input type="text" class="cand-bio" placeholder="Short description (optional)" />
    `;
    container.appendChild(row);
  }

  addCandidateRow();
  addCandidateRow();

  document.getElementById("addCandidateBtn").onclick = addCandidateRow;

  document.getElementById("electionForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);

    const startDate = new Date(form.get("startDate"));
    const endDate = new Date(form.get("endDate"));
    if (endDate <= startDate) {
      document.getElementById("msg").innerHTML = alertBox("End date must be after start date.");
      return;
    }

    const candidates = Array.from(container.querySelectorAll(".card")).map(row => ({
      candidateName: row.querySelector(".cand-name").value.trim(),
      party: row.querySelector(".cand-party").value.trim() || null,
      bio: row.querySelector(".cand-bio").value.trim() || null
    })).filter(c => c.candidateName !== "");

    if (candidates.length < 2) {
      document.getElementById("msg").innerHTML = alertBox("Please add at least 2 candidates with names.");
      return;
    }

    const btn = document.getElementById("createBtn");
    btn.disabled = true;
    btn.textContent = "Creating...";

    const payload = {
      title: form.get("title"),
      description: form.get("description"),
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      candidates
    };

    try {
      await Api.createElection(payload);
      document.getElementById("msg").innerHTML = alertBox("Election created successfully! Redirecting...", "success");
      setTimeout(() => navigate("#/elections"), 1200);
    } catch (err) {
      document.getElementById("msg").innerHTML = alertBox(err.message);
      btn.disabled = false;
      btn.textContent = "✅ Create Election";
    }
  });
}

async function renderAuditLogs() {
  appEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:1rem; margin-bottom:1rem;">
      <button class="btn btn-secondary" onclick="navigate('#/admin')">←</button>
      <h2 style="margin:0;">📋 Audit Logs (Forensics)</h2>
    </div>
    <div id="content">${loading()}</div>
  `;
  const content = document.getElementById("content");

  try {
    const logs = await Api.getAuditLogs();
    if (!logs.length) {
      content.innerHTML = `<div class="card" style="text-align:center;"><p class="muted">No audit logs recorded yet.</p></div>`;
      return;
    }

    const actions = [...new Set(logs.map(l => l.action))];
    content.innerHTML = `
      <div class="card" style="padding:0.8rem; margin-bottom:1rem;">
        <label>Filter by Action:</label>
        <select id="filterAction" style="margin-left:0.5rem;">
          <option value="">All Actions</option>
          ${actions.map(a => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join("")}
        </select>
        <span class="muted" style="margin-left:1rem; font-size:0.85rem;">${logs.length} total entries</span>
      </div>
      <div class="card" style="overflow-x:auto;">
        <table id="logsTable">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>User</th>
              <th>Action</th>
              <th>Details</th>
              <th>IP Address</th>
            </tr>
          </thead>
          <tbody>
            ${logs.map(l => `
              <tr data-action="${escapeHtml(l.action)}">
                <td style="white-space:nowrap;">${new Date(l.createdAt).toLocaleString()}</td>
                <td>${escapeHtml(l.userEmail || "—")}</td>
                <td><span class="tag">${escapeHtml(l.action)}</span></td>
                <td>${escapeHtml(l.details || "—")}</td>
                <td>${escapeHtml(l.ipAddress || "—")}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;

    document.getElementById("filterAction").onchange = function () {
      const val = this.value;
      document.querySelectorAll("#logsTable tbody tr").forEach(row => {
        row.style.display = (!val || row.dataset.action === val) ? "" : "none";
      });
    };
  } catch (err) {
    content.innerHTML = alertBox(err.message);
  }
}

async function renderVoters() {
  appEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:1rem; margin-bottom:1rem;">
      <button class="btn btn-secondary" onclick="navigate('#/admin')">←</button>
      <h2 style="margin:0;">👥 Voter Registry</h2>
    </div>
    <div id="content">${loading()}</div>
  `;
  const content = document.getElementById("content");

  try {
    const voters = await Api.getVoters();
    if (!voters.length) {
      content.innerHTML = `<div class="card" style="text-align:center;"><p class="muted">No voters registered yet.</p></div>`;
      return;
    }

    const votedCount = voters.filter(v => v.hasVoted).length;
    content.innerHTML = `
      <div class="summary-grid" style="grid-template-columns: repeat(3, 1fr); margin-bottom:1rem;">
        <div class="summary-stat">
          <div class="value">${voters.length}</div>
          <div class="label">Total Registered</div>
        </div>
        <div class="summary-stat">
          <div class="value">${votedCount}</div>
          <div class="label">Voted</div>
        </div>
        <div class="summary-stat">
          <div class="value">${voters.length > 0 ? ((votedCount / voters.length) * 100).toFixed(1) : 0}%</div>
          <div class="label">Turnout</div>
        </div>
      </div>
      <div class="card" style="overflow-x:auto;">
        <input type="text" id="voterSearch" placeholder="🔍 Search by name or email..." style="width:100%; margin-bottom:1rem;" />
        <table id="voterTable">
          <thead>
            <tr>
              <th>#</th>
              <th>Full Name</th>
              <th>Email</th>
              <th>Status</th>
              <th>Registered</th>
            </tr>
          </thead>
          <tbody>
            ${voters.map((v, i) => `
              <tr>
                <td>${i + 1}</td>
                <td>${escapeHtml(v.fullName)}</td>
                <td>${escapeHtml(v.email)}</td>
                <td>${v.hasVoted
                  ? `<span style="color:var(--accent); font-weight:bold;">✅ Voted</span>`
                  : `<span class="muted">⏳ Pending</span>`}
                </td>
                <td style="white-space:nowrap;">${v.createdAt ? new Date(v.createdAt).toLocaleDateString() : "—"}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;

    document.getElementById("voterSearch").oninput = function () {
      const q = this.value.toLowerCase();
      document.querySelectorAll("#voterTable tbody tr").forEach(row => {
        row.style.display = row.textContent.toLowerCase().includes(q) ? "" : "none";
      });
    };
  } catch (err) {
    content.innerHTML = alertBox(err.message);
  }
}

// ================================================================
// CHANGE PASSWORD VIEW (Admin + Voter)
// ================================================================
function renderChangePassword() {
  const role = Api.getRole();
  const backRoute = role === "Admin" ? "#/admin" : "#/elections";

  appEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:1rem; margin-bottom:1rem;">
      <button class="btn btn-secondary" onclick="navigate('${backRoute}')">←</button>
      <h2 style="margin:0;">🔑 Change Password</h2>
    </div>
    <div class="card" style="max-width:460px;">
      <p class="muted" style="margin-top:0;">
        Update your account password. You must provide your current password to confirm the change.
      </p>
      <div id="msg"></div>
      <form id="changePwForm">
        <label>Current Password</label>
        <input type="password" name="oldPassword" placeholder="Enter your current password" required />
        <label>New Password <span class="muted">(min 8 characters)</span></label>
        <input type="password" name="newPassword" minlength="8" placeholder="Enter new password" required />
        <label>Confirm New Password</label>
        <input type="password" name="confirmPassword" minlength="8" placeholder="Repeat new password" required />
        <div style="display:flex; gap:0.8rem; margin-top:0.5rem; flex-wrap:wrap;">
          <button class="btn" type="submit" id="changePwBtn">🔑 Update Password</button>
          <button type="button" class="btn btn-secondary" onclick="navigate('${backRoute}')">Cancel</button>
        </div>
      </form>
      <div style="margin-top:1.5rem; padding:1rem; background:var(--bg); border-radius:8px; font-size:0.82rem; color:var(--muted);">
        🔒 Passwords are hashed with <strong>BCrypt (cost 11)</strong> before storage. Your old password is never stored in plain text.
      </div>
    </div>
  `;

  document.getElementById("changePwForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const newPassword = form.get("newPassword");
    const confirmPassword = form.get("confirmPassword");

    if (newPassword !== confirmPassword) {
      document.getElementById("msg").innerHTML = alertBox("New passwords do not match.");
      return;
    }

    if (newPassword === form.get("oldPassword")) {
      document.getElementById("msg").innerHTML = alertBox("New password must be different from current password.");
      return;
    }

    const btn = document.getElementById("changePwBtn");
    btn.disabled = true;
    btn.textContent = "Updating...";

    try {
      await Api.changePassword({
        oldPassword: form.get("oldPassword"),
        newPassword
      });
      document.getElementById("msg").innerHTML = alertBox("Password updated successfully! Please log in again.", "success");
      setTimeout(() => {
        Api.clearSession();
        navigate("#/login");
      }, 2000);
    } catch (err) {
      document.getElementById("msg").innerHTML = alertBox(err.message);
      btn.disabled = false;
      btn.textContent = "🔑 Update Password";
    }
  });
}

// ================================================================
// ACCOUNT SETTINGS VIEW (Logout + Delete Account)
// ================================================================
function renderAccountSettings() {
  const role = Api.getRole();
  const name = Api.getFullName();
  const backRoute = role === "Admin" ? "#/admin" : "#/elections";

  appEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:1rem; margin-bottom:1rem;">
      <button class="btn btn-secondary" onclick="navigate('${backRoute}')">←</button>
      <h2 style="margin:0;">⚙️ Account Settings</h2>
    </div>

    <div class="card" style="max-width:460px; margin-bottom:1.5rem;">
      <h3 style="margin-top:0;">👤 ${escapeHtml(name)}</h3>
      <p class="muted">Role: ${escapeHtml(role)}</p>
      <div style="display:flex; gap:0.8rem; flex-wrap:wrap; margin-top:1rem;">
        <button class="btn btn-secondary" id="changePwLink">🔑 Change Password</button>
        <button class="btn btn-danger" id="logoutBtn">🚪 Logout</button>
      </div>
    </div>

    <div class="card" style="max-width:460px; border:1px solid var(--danger, #d9534f);">
      <h3 style="margin-top:0; color:var(--danger, #d9534f);">⚠️ Delete Account</h3>
      <p class="muted">
        This will <strong>permanently delete</strong> your account and remove your access
        to the voting system. This action cannot be undone.
      </p>
      <div id="msg"></div>
      <form id="deleteAccountForm">
        <label>Confirm your password</label>
        <input type="password" name="password" placeholder="Enter your password" required />
        <button class="btn btn-danger" type="submit" id="deleteBtn" style="margin-top:0.5rem;">
          🗑️ Permanently Delete My Account
        </button>
      </form>
    </div>
  `;

  document.getElementById("changePwLink").onclick = () => navigate("#/change-password");

  document.getElementById("logoutBtn").onclick = () => {
    Api.clearSession();
    navigate("#/login");
  };

  document.getElementById("deleteAccountForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const password = e.target.password.value;

    if (!confirm("Are you absolutely sure you want to permanently delete your account? This cannot be undone.")) {
      return;
    }

    const btn = document.getElementById("deleteBtn");
    btn.disabled = true;
    btn.textContent = "Deleting...";

    try {
      const res = await Api.deleteAccount({ password });
      document.getElementById("msg").innerHTML = alertBox(res.message || "Account deleted.", "success");
      setTimeout(() => {
        Api.clearSession();
        navigate("#/login");
      }, 1500);
    } catch (err) {
      document.getElementById("msg").innerHTML = alertBox(err.message);
      btn.disabled = false;
      btn.textContent = "🗑️ Permanently Delete My Account";
    }
  });
}

// ================================================================
// FORGOT PASSWORD — 3-Step OTP Flow (no login required)
// ================================================================
function renderForgotPassword() {
  showForgotStep1();
}

function showForgotStep1() {
  appEl.innerHTML = `
    <div class="card" style="max-width:440px; margin:2rem auto;">
      <div style="text-align:center; margin-bottom:1.5rem;">
        <div style="font-size:3rem;">🔑</div>
        <h2 style="margin:0.5rem 0;">Forgot Password</h2>
        <p class="muted">Enter your registered email address and we'll send you a 6-digit verification code.</p>
      </div>

      <div style="display:flex; gap:0.4rem; margin-bottom:1.5rem; align-items:center;">
        <div style="flex:1; height:4px; background:var(--accent); border-radius:4px;"></div>
        <div style="flex:1; height:4px; background:var(--ice); border-radius:4px;"></div>
        <div style="flex:1; height:4px; background:var(--ice); border-radius:4px;"></div>
        <span class="muted" style="font-size:0.78rem; white-space:nowrap;">Step 1 of 3</span>
      </div>

      <div id="msg"></div>
      <form id="step1Form">
        <label>Email Address</label>
        <input type="email" name="email" placeholder="you@example.com" required autofocus />
        <button class="btn" type="submit" id="sendBtn" style="margin-top:0.5rem;">
          📧 Send Verification Code
        </button>
      </form>
      <p class="muted" style="text-align:center; margin-top:1rem;">
        Remember your password? <a href="#/login">Back to Login</a>
      </p>
    </div>
  `;

  document.getElementById("step1Form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = e.target.email.value.trim();
    const btn = document.getElementById("sendBtn");
    btn.disabled = true;
    btn.textContent = "Sending...";

    try {
      await Api.sendOtp({ email });
      document.getElementById("msg").innerHTML = alertBox(
        "A 6-digit verification code has been sent to your email. Check your inbox and spam folder.", "success"
      );
      setTimeout(() => showForgotStep2(email), 1500);
    } catch (err) {
      document.getElementById("msg").innerHTML = alertBox(err.message);
      btn.disabled = false;
      btn.textContent = "📧 Send Verification Code";
    }
  });
}

function showForgotStep2(email) {
  appEl.innerHTML = `
    <div class="card" style="max-width:440px; margin:2rem auto;">
      <div style="text-align:center; margin-bottom:1.5rem;">
        <div style="font-size:3rem;">📬</div>
        <h2 style="margin:0.5rem 0;">Enter Verification Code</h2>
        <p class="muted">We sent a 6-digit code to <strong>${escapeHtml(email)}</strong>.<br/>
        It expires in <strong>10 minutes</strong>.</p>
      </div>

      <div style="display:flex; gap:0.4rem; margin-bottom:1.5rem; align-items:center;">
        <div style="flex:1; height:4px; background:var(--accent); border-radius:4px;"></div>
        <div style="flex:1; height:4px; background:var(--accent); border-radius:4px;"></div>
        <div style="flex:1; height:4px; background:var(--ice); border-radius:4px;"></div>
        <span class="muted" style="font-size:0.78rem; white-space:nowrap;">Step 2 of 3</span>
      </div>

      <div id="msg"></div>
      <form id="step2Form">
        <label>6-Digit Verification Code</label>
        <input type="text" name="otp" maxlength="6" minlength="6"
               placeholder="e.g. 483920"
               style="font-size:1.6rem; letter-spacing:8px; text-align:center; font-weight:bold;"
               required autofocus />
        <button class="btn" type="submit" id="verifyBtn" style="margin-top:0.5rem;">
          ✅ Verify Code
        </button>
      </form>
      <p class="muted" style="text-align:center; margin-top:1rem; font-size:0.85rem;">
        Didn't receive it?
        <a href="#" id="resendLink" style="color:var(--accent);">Resend code</a>
        &nbsp;|&nbsp;
        <a href="#/forgot-password">Start over</a>
      </p>
    </div>
  `;

  document.getElementById("step2Form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const otp = e.target.otp.value.trim();
    const btn = document.getElementById("verifyBtn");
    btn.disabled = true;
    btn.textContent = "Verifying...";

    try {
      await Api.verifyOtp({ email, otpCode: otp });
      document.getElementById("msg").innerHTML = alertBox("Code verified!", "success");
      setTimeout(() => showForgotStep3(email, otp), 800);
    } catch (err) {
      document.getElementById("msg").innerHTML = alertBox(err.message);
      btn.disabled = false;
      btn.textContent = "✅ Verify Code";
    }
  });

  document.getElementById("resendLink").addEventListener("click", async (ev) => {
    ev.preventDefault();
    const link = document.getElementById("resendLink");
    link.textContent = "Sending...";
    try {
      await Api.sendOtp({ email });
      document.getElementById("msg").innerHTML = alertBox("A new code has been sent.", "success");
    } catch (err) {
      document.getElementById("msg").innerHTML = alertBox(err.message);
    }
    link.textContent = "Resend code";
  });
}

function showForgotStep3(email, otp) {
  appEl.innerHTML = `
    <div class="card" style="max-width:440px; margin:2rem auto;">
      <div style="text-align:center; margin-bottom:1.5rem;">
        <div style="font-size:3rem;">🔐</div>
        <h2 style="margin:0.5rem 0;">Set New Password</h2>
        <p class="muted">Choose a new password for <strong>${escapeHtml(email)}</strong>.</p>
      </div>

      <div style="display:flex; gap:0.4rem; margin-bottom:1.5rem; align-items:center;">
        <div style="flex:1; height:4px; background:var(--accent); border-radius:4px;"></div>
        <div style="flex:1; height:4px; background:var(--accent); border-radius:4px;"></div>
        <div style="flex:1; height:4px; background:var(--accent); border-radius:4px;"></div>
        <span class="muted" style="font-size:0.78rem; white-space:nowrap;">Step 3 of 3</span>
      </div>

      <div id="msg"></div>
      <form id="step3Form">
        <label>New Password <span class="muted">(min 8 characters)</span></label>
        <input type="password" name="newPassword" minlength="8" required autofocus />
        <label>Confirm New Password</label>
        <input type="password" name="confirmPassword" minlength="8" required />
        <button class="btn" type="submit" id="resetBtn" style="margin-top:0.5rem;">
          🔑 Reset Password
        </button>
      </form>
    </div>
  `;

  document.getElementById("step3Form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const newPassword = e.target.newPassword.value;
    const confirmPassword = e.target.confirmPassword.value;

    if (newPassword !== confirmPassword) {
      document.getElementById("msg").innerHTML = alertBox("Passwords do not match.");
      return;
    }

    const btn = document.getElementById("resetBtn");
    btn.disabled = true;
    btn.textContent = "Resetting...";

    try {
      await Api.resetPassword({ email, otpCode: otp, newPassword });
      document.getElementById("msg").innerHTML = alertBox("Password reset successfully! Redirecting to login...", "success");
      setTimeout(() => navigate("#/login"), 1500);
    } catch (err) {
      document.getElementById("msg").innerHTML = alertBox(err.message);
      btn.disabled = false;
      btn.textContent = "🔑 Reset Password";
    }
  });
}