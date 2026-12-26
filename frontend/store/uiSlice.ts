import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error';
  text: string;
}

interface UiState {
  activeDocId: string | null;
  toasts: ToastMessage[];
}

const initialState: UiState = {
  activeDocId: null,
  toasts: [],
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setActiveDocId(state, action: PayloadAction<string | null>) {
      state.activeDocId = action.payload;
    },
    addToast(state, action: PayloadAction<ToastMessage>) {
      state.toasts.push(action.payload);
    },
    dismissToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const { setActiveDocId, addToast, dismissToast } = uiSlice.actions;
export default uiSlice.reducer;
