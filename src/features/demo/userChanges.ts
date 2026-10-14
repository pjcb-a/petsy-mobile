import AsyncStorage from "@react-native-async-storage/async-storage";

export function userChangesKey(accountId: string): string {
  return `@petsy/user-changes/v1/${accountId}`;
}

export async function persistUserChange(
  entries: [string, string][],
  accountId: string | null,
): Promise<void> {
  await AsyncStorage.multiSet(
    accountId
      ? [...entries, [userChangesKey(accountId), "true"]]
      : entries,
  );
}

export async function hasUserChanges(accountId: string): Promise<boolean> {
  return (await AsyncStorage.getItem(userChangesKey(accountId))) === "true";
}
