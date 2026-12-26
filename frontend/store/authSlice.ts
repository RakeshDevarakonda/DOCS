import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { api } from '../services/api';
import type { User } from '../types';

interface AuthState {
  user: User | null;
  checkingAuth: boolean;
}

const initialState: AuthState = {
  user: null,
  checkingAuth: true,
};

export const fetchCurrentUser = createAsyncThunk('auth/me', async () => {
  const res = await api.auth.me();
  return res.user;
});

export const logoutUser = createAsyncThunk('auth/logout', async () => {
  try {
    await api.auth.logout();
  } catch {
    // ignore logout errors
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<User | null>) {
      state.user = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCurrentUser.pending, (state) => {
        state.checkingAuth = true;
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.user = action.payload;
        state.checkingAuth = false;
      })
      .addCase(fetchCurrentUser.rejected, (state) => {
        state.user = null;
        state.checkingAuth = false;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
      });
  },
});

export const { setUser } = authSlice.actions;
export default authSlice.reducer;
