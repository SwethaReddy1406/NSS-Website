import { BrowserRouter, Routes, Route } from "react-router-dom";

import PublicActivities from "./pages/PublicActivities";
import Home from "./pages/Home";
import About from "./pages/About";
import Units from "./pages/Units";
import Contact from "./pages/Contact";

import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import ProtectedRoute from "./pages/ProtectedRoute";

import Activities from "./pages/Activities";
import UnitsManagement from "./pages/UnitsManagement";
import Events from "./pages/Events";
import VolunteerManagement from "./pages/VolunteerManagement";
import Attendance from "./pages/Attendance";

import Notifications from "./pages/dashboard/Notifications";
import ContactMessages from "./pages/dashboard/ContactMessages";
import Documentation from "./pages/Documentation";

import VolunteerDashboard from "./pages/VolunteerDashboard";
import VolunteerProtectedRoute from "./pages/VolunteerProtectedRoute";

import ActivateVolunteer from "./pages/ActivateVolunteer";
import PublicRegistration from "./pages/PublicRegistration";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public pages */}
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/units" element={<Units />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/register" element={<PublicRegistration />} />
        <Route path="/login" element={<Login />} />
        <Route path="/activate" element={<ActivateVolunteer />} />
        <Route path="/activities" element={<PublicActivities />} />

        {/* Coordinator dashboard */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* Coordinator activities */}
        <Route
          path="/dashboard/activities"
          element={
            <ProtectedRoute>
              <Activities />
            </ProtectedRoute>
          }
        />

        {/* Coordinator notifications */}
        <Route
          path="/dashboard/notifications"
          element={
            <ProtectedRoute>
              <Notifications />
            </ProtectedRoute>
          }
        />

        {/* Coordinator contact messages */}
        <Route
          path="/dashboard/contact-messages"
          element={
            <ProtectedRoute>
              <ContactMessages />
            </ProtectedRoute>
          }
        />

        {/* Coordinator documentation centre */}
        <Route
          path="/dashboard/documentation"
          element={
            <ProtectedRoute>
              <Documentation />
            </ProtectedRoute>
          }
        />

        {/* Other coordinator pages */}
        <Route
          path="/units-management"
          element={
            <ProtectedRoute>
              <UnitsManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/events"
          element={
            <ProtectedRoute>
              <Events />
            </ProtectedRoute>
          }
        />

        <Route
          path="/volunteers"
          element={
            <ProtectedRoute>
              <VolunteerManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/attendance"
          element={
            <ProtectedRoute>
              <Attendance />
            </ProtectedRoute>
          }
        />

        {/* Volunteer pages */}
        <Route
          path="/volunteer-dashboard"
          element={
            <VolunteerProtectedRoute>
              <VolunteerDashboard />
            </VolunteerProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
