import { Platform } from "react-native";

// The published web app is a demo too. Native release registrations stay empty.
export const DEMO_MODE = __DEV__ || Platform.OS === "web";
