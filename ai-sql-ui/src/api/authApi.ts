import axios from "axios";
import { AUTH_API_BASE_URL as API_URL } from "./config";

export const loginUser = async (username: string, password: string) => {
  try {
    const response = await axios.post(`${API_URL}/login/`, {
      username: username,
      password: password,
    });

    return response.data;
  } catch (error) {
    throw error;
  }
};

export const registerUser = async (
  username: string,
  email: string,
  password: string
) => {
  try {
    const response = await axios.post(`${API_URL}/register/`, {
      username,
      email,
      password,
    });

    return response.data;
  } catch (error) {
    throw error;
  }
};

export const logoutUser = async (refresh: string | null, access: string | null) => {
  if (!refresh || !access) {
    return;
  }

  try {
    const response = await axios.post(
      `${API_URL}/logout/`,
      { refresh },
      {
        headers: {
          Authorization: `Bearer ${access}`,
        },
      }
    );

    return response.data;
  } catch (error) {
    throw error;
  }
};

export const sendOtp = async (email: string) => {
  try {
    const response = await axios.post(`${API_URL}/forgot-password/`, {
      email,
    });

    return response.data;
  } catch (error) {
    throw error;
  }
};

export const verifyOtp = async (email: string, otp: string) => {
  try {
    const response = await axios.post(`${API_URL}/verify-otp/`, {
      email,
      otp,
    });

    return response.data;
  } catch (error) {
    throw error;
  }
};

export const resetPassword = async (email: string, newPassword: string) => {
  try {
    const response = await axios.post(`${API_URL}/reset-password/`, {
      email,
      new_password: newPassword,
    });

    return response.data;
  } catch (error) {
    throw error;
  }
};
