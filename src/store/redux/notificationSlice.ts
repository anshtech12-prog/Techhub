import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type ToastVariant = "success" | "error" | "info";

export interface AppNotification {
  id: string;
  title: string;
  message?: string;
  variant: ToastVariant;
  createdAt: number;
}

interface NotificationState {
  items: AppNotification[];
}

const initialState: NotificationState = {
  items: [],
};

const notificationSlice = createSlice({
  name: "notifications",
  initialState,
  reducers: {
    pushNotification: (
      state,
      action: PayloadAction<Omit<AppNotification, "id" | "createdAt">>
    ) => {
      state.items.push({
        ...action.payload,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
      });
    },
    dismissNotification: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((n) => n.id !== action.payload);
    },
    clearAllNotifications: (state) => {
      state.items = [];
    },
  },
});

export const {
  pushNotification,
  dismissNotification,
  clearAllNotifications,
} = notificationSlice.actions;

export default notificationSlice.reducer;
