import RNToast from "react-native-toast-message";

export const toast = {
  success: (message: string) => RNToast.show({ type: "success", text1: message, position: "bottom" }),
  error: (message: string) => RNToast.show({ type: "error", text1: message, position: "bottom" }),
};
