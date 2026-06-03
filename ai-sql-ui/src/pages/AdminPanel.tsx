import {
  Box,
  Typography,
  Card,
  CardContent,
  IconButton,
  Menu,
  MenuItem,
  Avatar,
  Button,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import PersonIcon from "@mui/icons-material/Person";
import TableChartIcon from "@mui/icons-material/TableChart";
import { useNavigate } from "react-router-dom";
import { useState } from "react";

const users = [
  { id: 1, name: "Admin", role: "ADMIN" },
  // { id: 2, name: "John", role: "USER" },
  // { id: 3, name: "Sarah", role: "USER" }
];

export default function AdminPanel() {
  const navigate = useNavigate();

  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const open = Boolean(anchorEl);

  const handleClick = (
    event: React.MouseEvent<HTMLElement>
  ) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  return (
    <Box p={4}>
      <Box display="flex" alignItems="center" mb={4}>
        <IconButton onClick={() => navigate("/dashboard")}>
          <ArrowBackIcon sx={{ color: "#9fd2ff" }} />
        </IconButton>

        <Typography
          variant="h4"
          fontWeight="bold"
          sx={{
            ml: 1,
            color: "#f4f8ff",
          }}
        >
          Admin Control Panel
        </Typography>
      </Box>

      <Card
        sx={{
          background: "rgba(12, 23, 38, 0.74)",
          borderRadius: 5,
          border: "1px solid rgba(143,211,255,0.08)",
        }}
      >
        <CardContent>
          {users.map((user) => (
            <Box
              key={user.id}
              display="flex"
              justifyContent="space-between"
              alignItems="center"
              mb={2}
              sx={{
                p: 2,
                borderRadius: 2,
                transition: "all 0.25s ease",
                "&:hover": {
                  background: "rgba(255,255,255,0.04)",
                  transform: "translateX(4px)",
                  borderLeft: "3px solid #9fd2ff",
                },
              }}
            >
              <Box display="flex" alignItems="center">
                <Avatar
                  sx={{
                    bgcolor: "#4f84cf",
                    width: 36,
                    height: 36,
                    mr: 2,
                  }}
                >
                  <PersonIcon />
                </Avatar>

                <Box>
                  <Typography fontWeight="bold">{user.name}</Typography>
                  <Typography variant="caption" sx={{ color: "#90a3bf" }}>
                    Role: {user.role}
                  </Typography>
                </Box>
              </Box>

              {/* Dropdown */}
              <IconButton
                onClick={handleClick}
              >
                <MoreVertIcon sx={{ color: "#e5e7eb" }} />
              </IconButton>
            </Box>
          ))}
        </CardContent>
      </Card>

      <Button
        variant="outlined"
        startIcon={<TableChartIcon />}
        onClick={() => navigate("/admin/activity")}
        sx={{
          mt: 3,
          color: "#9fd2ff",
          borderColor: "rgba(159,210,255,0.4)",
          borderRadius: 2,
          "&:hover": {
            background: "rgba(159,210,255,0.08)",
            borderColor: "#9fd2ff",
          },
        }}
      >
        View User Activity Table
      </Button>

      <Menu anchorEl={anchorEl} open={open} onClose={handleClose}>
        <MenuItem onClick={handleClose}>Change Role</MenuItem>
        <MenuItem onClick={handleClose}>Reset Password</MenuItem>
        <MenuItem onClick={handleClose} sx={{ color: "#9fd2ff" }}>
          Remove User
        </MenuItem>
      </Menu>
    </Box>
  );
}
