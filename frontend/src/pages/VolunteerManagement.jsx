
import { apiFetch } from "../api.js";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./VolunteerManagement.css";

const API = "/api/volunteers";

const emptyForm = {
  fullName: "",
  studentId: "",
  email: "",
  phone: "",
  department: "",
  academicYear: "",
  unitName: "",
};

// Safely read JSON or plain-text API responses.
const readResponse = async (response) => {
  const text = await response.text();

  if (!text) {
    return {};
  }

  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
};

function VolunteerManagement() {
  const [volunteers, setVolunteers] = useState([]);
  const [archivedVolunteers, setArchivedVolunteers] = useState([]);
  const [view, setView] = useState("active");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [form, setForm] = useState(emptyForm);

  // Activation link states
  const [activationLink, setActivationLink] = useState("");
  const [activationVolunteerId, setActivationVolunteerId] = useState(null);
  const [activationLoadingId, setActivationLoadingId] = useState(null);

  // Load volunteers
  const loadVolunteers = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiFetch(API);

      if (!response.ok) {
        const data = await readResponse(response);
        throw new Error(
          data.message || `Unable to load volunteers (${response.status}).`
        );
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("Invalid volunteer data received from server.");
      }

      setVolunteers(data);

      const archivedResponse = await apiFetch(`${API}/archived`);
      if (!archivedResponse.ok) {
        const archivedData = await readResponse(archivedResponse);
        throw new Error(archivedData.message || "Unable to load archived volunteers.");
      }

      const archivedData = await archivedResponse.json();
      if (!Array.isArray(archivedData)) {
        throw new Error("Invalid archived volunteer data.");
      }
      setArchivedVolunteers(archivedData);
    } catch (err) {
      setError(err.message || "Unable to load volunteers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVolunteers();
  }, []);

  // Get CSRF token
  const getCsrfToken = async () => {
    const response = await apiFetch("/api/auth/csrf");

    if (!response.ok) {
      throw new Error(
        `Could not obtain security token (${response.status}). Please log in again.`
      );
    }

    const data = await readResponse(response);

    if (!data.token) {
      throw new Error("Security token was not received. Please log in again.");
    }

    return data.token;
  };

  // Form input handler
  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  // Open create form
  const openCreateForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(true);
    setError("");
    setSuccess("");
  };

  // Open edit form
  const openEditForm = (volunteer) => {
    setForm({
      fullName: volunteer.fullName || "",
      studentId: volunteer.studentId || "",
      email: volunteer.email || "",
      phone: volunteer.phone || "",
      department: volunteer.department || "",
      academicYear: volunteer.academicYear || "",
      unitName: volunteer.unitName || "",
    });

    setEditingId(volunteer.id);
    setShowForm(true);
    setError("");
    setSuccess("");
  };

  // Create or update volunteer
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const token = await getCsrfToken();

      const payload = {
        fullName: form.fullName.trim(),
        studentId: form.studentId.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        department: form.department.trim(),
        academicYear: form.academicYear.trim(),
        unitName: form.unitName.trim(),
      };

      const url = editingId ? `${API}/${editingId}` : API;
      const method = editingId ? "PUT" : "POST";

      const response = await apiFetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "X-XSRF-TOKEN": token,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await readResponse(response);
        throw new Error(
          data.message || `Failed to save volunteer (${response.status}).`
        );
      }

      const wasEditing = Boolean(editingId);

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);

      setSuccess(
        wasEditing
          ? "Volunteer updated successfully."
          : "Volunteer added successfully."
      );

      await loadVolunteers();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Approve or reject registration
  const handleStatusChange = async (volunteer, status) => {
    const action = status === "ACTIVE" ? "approve" : "reject";

    if (
      !window.confirm(
        `Are you sure you want to ${action} ${volunteer.fullName}?`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");
    setActivationLink("");
    setActivationVolunteerId(null);

    try {
      const token = await getCsrfToken();

      const response = await apiFetch(
        `${API}/${volunteer.id}/status?status=${status}`,
        {
          method: "PATCH",
          headers: {
            "X-XSRF-TOKEN": token,
          },
        }
      );

      if (!response.ok) {
        const data = await readResponse(response);
        throw new Error(
          data.message || `Failed to ${action} volunteer (${response.status}).`
        );
      }

      setSuccess(`Volunteer ${action}d successfully.`);
      await loadVolunteers();
    } catch (err) {
      setError(err.message);
    }
  };

  // Generate volunteer activation link
  const handleGenerateActivation = async (volunteer) => {
    setError("");
    setSuccess("");
    setActivationLink("");
    setActivationVolunteerId(null);
    setActivationLoadingId(volunteer.id);

    try {
      const token = await getCsrfToken();

      const response = await apiFetch(
        `/api/volunteer-activation/${volunteer.id}/generate`,
        {
          method: "POST",
          headers: {
            "X-XSRF-TOKEN": token,
          },
        }
      );

      const data = await readResponse(response);

      if (!response.ok) {
        if (response.status === 403) {
          throw new Error(
            "Access denied (403). Your coordinator session may have expired, or the server rejected the request. Please log out, log in again as Coordinator, and retry."
          );
        }

        throw new Error(
          data.message ||
            `Failed to generate activation link (${response.status}).`
        );
      }

      if (!data.activationUrl) {
        throw new Error(
          data.message || "The server did not return an activation link."
        );
      }

      setActivationLink(data.activationUrl);
      setActivationVolunteerId(volunteer.id);

      setSuccess(
        `Activation link generated for ${volunteer.fullName}.`
      );
    } catch (err) {
      setError(err.message || "Unable to generate activation link.");
    } finally {
      setActivationLoadingId(null);
    }
  };

  // Copy activation link
  const handleCopyActivationLink = async () => {
    try {
      await navigator.clipboard.writeText(activationLink);
      setSuccess("Activation link copied to clipboard!");
    } catch {
      setError("Unable to copy link. Please copy it manually.");
    }
  };

  // Delete volunteer
  const handleDelete = async (volunteer) => {
    if (
      !window.confirm(
        `Archive ${volunteer.fullName}? Their login will be disabled, but all records will be preserved.`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const token = await getCsrfToken();

      const response = await apiFetch(`${API}/${volunteer.id}`, {
        method: "DELETE",
        headers: {
          "X-XSRF-TOKEN": token,
        },
      });

      if (!response.ok) {
        const data = await readResponse(response);
        throw new Error(
          data.message || `Failed to archive volunteer (${response.status}).`
        );
      }

      setSuccess("Volunteer archived successfully. All records have been preserved.");
      setActivationLink("");
      setActivationVolunteerId(null);

      await loadVolunteers();
    } catch (err) {
      setError(err.message);
    }
  };

  // Restore archived volunteer
  const handleRestore = async (volunteer) => {
    if (!window.confirm(`Restore ${volunteer.fullName}? Their existing login will be re-enabled.`)) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const token = await getCsrfToken();
      const response = await apiFetch(`${API}/${volunteer.id}/restore`, {
        method: "POST",
        headers: { "X-XSRF-TOKEN": token },
      });

      const data = await readResponse(response);
      if (!response.ok) {
        throw new Error(data.message || `Failed to restore volunteer (${response.status}).`);
      }

      setSuccess(`${volunteer.fullName} restored successfully.`);
      await loadVolunteers();
      setView("active");
    } catch (err) {
      setError(err.message || "Unable to restore volunteer.");
    }
  };

  // Search and filter
  const filteredVolunteers = volunteers.filter((volunteer) => {
    const searchText = search.toLowerCase();

    const matchesSearch =
      (volunteer.fullName || "").toLowerCase().includes(searchText) ||
      (volunteer.studentId || "").toLowerCase().includes(searchText) ||
      (volunteer.email || "").toLowerCase().includes(searchText) ||
      (volunteer.unitName || "").toLowerCase().includes(searchText);

    const matchesStatus =
      statusFilter === "ALL" ||
      volunteer.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const filteredArchivedVolunteers = archivedVolunteers.filter((volunteer) => {
    const searchText = search.toLowerCase();
    return (
      (volunteer.fullName || "").toLowerCase().includes(searchText) ||
      (volunteer.studentId || "").toLowerCase().includes(searchText) ||
      (volunteer.email || "").toLowerCase().includes(searchText) ||
      (volunteer.unitName || "").toLowerCase().includes(searchText)
    );
  });

  const pendingCount = volunteers.filter(
    (v) => v.status === "PENDING"
  ).length;

  const activeCount = volunteers.filter(
    (v) => v.status === "ACTIVE"
  ).length;

  const rejectedCount = volunteers.filter(
    (v) => v.status === "REJECTED"
  ).length;

  return (
    <div className="volunteer-management">
      {/* Header */}
      <div className="volunteer-management-header">
        <div>
          <Link to="/dashboard" className="volunteer-management-back">
            ← Back to Dashboard
          </Link>

          <h1>Volunteer Management</h1>

          <p>
            Manage NSS volunteers, registrations and approval requests.
          </p>
        </div>

        <button
          className="volunteer-add-btn"
          onClick={openCreateForm}
        >
          + Add Volunteer
        </button>
      </div>

      {/* Statistics */}
      <div className="volunteer-management-stats">
        <div className="volunteer-stat-card">
          <span>Total Volunteers</span>
          <strong>{volunteers.length}</strong>
        </div>

        <div className="volunteer-stat-card">
          <span>Pending Approval</span>
          <strong>{pendingCount}</strong>
        </div>

        <div className="volunteer-stat-card">
          <span>Active Volunteers</span>
          <strong>{activeCount}</strong>
        </div>

        <div className="volunteer-stat-card">
          <span>Rejected</span>
          <strong>{rejectedCount}</strong>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="volunteer-management-error">
          {error}
        </div>
      )}

      {success && (
        <div
          style={{
            background: "#e8f7ec",
            color: "#176b35",
            padding: "12px 16px",
            borderRadius: "8px",
            marginBottom: "16px",
          }}
        >
          {success}
        </div>
      )}

      {/* Activation link panel */}
      {activationLink && (
        <div
          style={{
            padding: "18px",
            marginBottom: "20px",
            border: "1px solid #b7dfc2",
            borderRadius: "10px",
            background: "#f2fbf4",
          }}
        >
          <h3 style={{ marginTop: 0 }}>
            Volunteer Account Activation Link
          </h3>

          <p>
            Share this link with the volunteer. They can open it
            and create their own password.
          </p>

          <input
            type="text"
            readOnly
            value={activationLink}
            style={{
              width: "100%",
              padding: "10px",
              marginBottom: "10px",
              boxSizing: "border-box",
            }}
          />

          <button
            onClick={handleCopyActivationLink}
            style={{
              padding: "10px 18px",
              cursor: "pointer",
            }}
          >
            📋 Copy Activation Link
          </button>

          <button
            onClick={() => {
              setActivationLink("");
              setActivationVolunteerId(null);
            }}
            style={{
              padding: "10px 18px",
              marginLeft: "10px",
              cursor: "pointer",
            }}
          >
            Close
          </button>
        </div>
      )}

      {/* Form */}
      {showForm && (
        <div className="volunteer-form-card">
          <h2>{editingId ? "Edit Volunteer" : "Add New Volunteer"}</h2>

          <form onSubmit={handleSubmit}>
            <div className="volunteer-form-grid">
              <div className="volunteer-field">
                <label>Full Name *</label>
                <input
                  name="fullName"
                  value={form.fullName}
                  onChange={handleChange}
                  required
                  maxLength={120}
                  placeholder="Enter full name"
                />
              </div>

              <div className="volunteer-field">
                <label>Student ID *</label>
                <input
                  name="studentId"
                  value={form.studentId}
                  onChange={handleChange}
                  required
                  maxLength={50}
                  disabled={Boolean(editingId)}
                  placeholder="Enter student ID"
                />
              </div>

              <div className="volunteer-field">
                <label>Email *</label>
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                  maxLength={150}
                  placeholder="Enter email address"
                />
              </div>

              <div className="volunteer-field">
                <label>Phone</label>
                <input
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  maxLength={20}
                  placeholder="Enter phone number"
                />
              </div>

              <div className="volunteer-field">
                <label>Department</label>
                <input
                  name="department"
                  value={form.department}
                  onChange={handleChange}
                  placeholder="Example: CSE"
                />
              </div>

              <div className="volunteer-field">
                <label>Academic Year</label>
                <input
                  name="academicYear"
                  value={form.academicYear}
                  onChange={handleChange}
                  placeholder="Example: P2"
                />
              </div>

              <div className="volunteer-field volunteer-full-width">
                <label>NSS Unit</label>
                <input
                  name="unitName"
                  value={form.unitName}
                  onChange={handleChange}
                  placeholder="Example: NSS Unit 1"
                />
              </div>
            </div>

            <div className="volunteer-form-actions">
              <button
                type="button"
                className="volunteer-cancel-btn"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setForm(emptyForm);
                }}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="volunteer-save-btn"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Volunteer"
                    : "Add Volunteer"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Volunteers table */}
      <div className="volunteer-table-card">
        <div className="volunteer-table-heading">
          <h2>{view === "active" ? "Active Volunteers" : "Archived Volunteers"}</h2>

          <button
            className="volunteer-refresh-btn"
            onClick={loadVolunteers}
          >
            ↻ Refresh
          </button>
        </div>

        <div style={{ display: "flex", gap: "10px", marginBottom: "16px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => { setView("active"); setSearch(""); }}
            style={{ padding: "9px 16px", cursor: "pointer", borderRadius: "6px",
              border: "1px solid #2563eb",
              background: view === "active" ? "#2563eb" : "white",
              color: view === "active" ? "white" : "#2563eb" }}
          >
            Active Volunteers ({volunteers.length})
          </button>
          <button
            type="button"
            onClick={() => { setView("archived"); setSearch(""); }}
            style={{ padding: "9px 16px", cursor: "pointer", borderRadius: "6px",
              border: "1px solid #64748b",
              background: view === "archived" ? "#64748b" : "white",
              color: view === "archived" ? "white" : "#334155" }}
          >
            Archived Volunteers ({archivedVolunteers.length})
          </button>
        </div>

        {/* Search and filters */}
        <div className="volunteer-filters">
          <input
            type="search"
            placeholder="Search name, ID, email or unit..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {view === "active" && <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="ACTIVE">Active</option>
            <option value="REJECTED">Rejected</option>
          </select>}
        </div>

        {loading ? (
          <div className="volunteer-loading">
            Loading volunteers...
          </div>
        ) : (view === "active" ? filteredVolunteers : filteredArchivedVolunteers).length === 0 ? (
          <div className="volunteer-empty">
            <h3>No volunteers found</h3>
            <p>{view === "active" ? "Try changing your search or add a volunteer." : "No archived volunteers found."}</p>
          </div>
        ) : (
          <div className="volunteer-table-scroll">
            <table className="volunteer-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Student ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Unit</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {(view === "active" ? filteredVolunteers : filteredArchivedVolunteers).map((volunteer) => (
                  <tr key={volunteer.id}>
                    <td>#{volunteer.id}</td>
                    <td>{volunteer.studentId}</td>
                    <td>
                      <strong>{volunteer.fullName}</strong>
                    </td>
                    <td>{volunteer.email}</td>
                    <td>{volunteer.phone || "—"}</td>
                    <td>{volunteer.unitName || "—"}</td>

                    <td>
                      <span
                        className={`volunteer-status status-${(
                          volunteer.status || "PENDING"
                        ).toLowerCase()}`}
                      >
                        {volunteer.status || "PENDING"}
                      </span>
                    </td>

                    <td>
                      <div className="volunteer-actions">
                        {view === "archived" ? (
                          <button
                            type="button"
                            onClick={() => handleRestore(volunteer)}
                            style={{ padding: "7px 12px", cursor: "pointer",
                              background: "#15803d", color: "white",
                              border: "none", borderRadius: "5px" }}
                          >
                            Restore
                          </button>
                        ) : (
                          <>
                        {volunteer.status === "PENDING" && (
                          <>
                            <button
                              className="volunteer-approve-btn"
                              onClick={() =>
                                handleStatusChange(volunteer, "ACTIVE")
                              }
                            >
                              Approve
                            </button>

                            <button
                              className="volunteer-reject-btn"
                              onClick={() =>
                                handleStatusChange(volunteer, "REJECTED")
                              }
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {volunteer.status === "ACTIVE" && (
                          <button
                            onClick={() =>
                              handleGenerateActivation(volunteer)
                            }
                            disabled={
                              activationLoadingId === volunteer.id
                            }
                            style={{
                              padding: "7px 10px",
                              cursor: "pointer",
                              background: "#2563eb",
                              color: "white",
                              border: "none",
                              borderRadius: "5px",
                            }}
                          >
                            {activationLoadingId === volunteer.id
                              ? "Generating..."
                              : "🔑 Activation Link"}
                          </button>
                        )}

                        <button
                          className="volunteer-edit-btn"
                          onClick={() => openEditForm(volunteer)}
                        >
                          Edit
                        </button>

                        <button
                          className="volunteer-delete-btn"
                          onClick={() => handleDelete(volunteer)}
                        >
                          Archive
                        </button>
                          </>
                        )}
                      </div>

                      {activationVolunteerId === volunteer.id &&
                        activationLink && (
                          <div style={{ marginTop: "8px" }}>
                            <small>
                              Activation link generated above.
                            </small>
                          </div>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default VolunteerManagement;

