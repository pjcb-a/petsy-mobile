import { Platform, Text, View } from "react-native";

export default function index() {
  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <Text>Welcome to Petsy!</Text>
      <Text>Running on: {Platform.OS}</Text>
    </View>
  );
}
