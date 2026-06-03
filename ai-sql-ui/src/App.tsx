import { Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import ChatHistory from "./pages/ChatHistory";
import Favourites from "./pages/Favourites";
import AdminPanel from "./pages/AdminPanel";
import AdminActivity from "./pages/AdminActivity";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import PromptBuilder from "./pages/PromptBuilder";
import ManageAIMetadata from "./pages/ManageAIMetadata";
import ManageSubjectArea from "./pages/ManageSubjectArea";


function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedRoute>
            <ChatHistory />
          </ProtectedRoute>
        }
      />
      <Route
        path="/favourites"
        element={
          <ProtectedRoute>
            <Favourites />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute requireAdmin>
            <AdminPanel />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/activity"
        element={
          <ProtectedRoute requireAdmin>
            <AdminActivity />
          </ProtectedRoute>
        }
      />

      <Route path="/admin/prompts" element={
          <ProtectedRoute requireAdmin><PromptBuilder /></ProtectedRoute>} />
      <Route
        path="/admin/metadata"
        element={
          <ProtectedRoute requireAdmin>
            <ManageAIMetadata />
          </ProtectedRoute>
        }
      />
          <Route
        path="/admin/subject-area"
        element={
          <ProtectedRoute requireAdmin>
            <ManageSubjectArea />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
 
export default App;
 
 
