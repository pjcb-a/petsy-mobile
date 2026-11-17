export const colors = {
  primary: "#00788a",
  primaryHover: "#006575",
  primarySoft: "#e3f3f5",
  secondary: "#f8e87a",
  secondaryHover: "#efdc60",

  /* Backgrounds */
  background: "#fffdf8",
  surface: "#ffffff",
  surfaceMuted: "#f3f2ec",

  /* Text */
  text: "#222320",
  textMuted: "#62645c",
  textOnPrimary: "#ffffff",
  textOnSecondary: "#222320",

  /* Borders and focus */
  border: "#e6e5dd",
  borderStrong: "#c5c7bd",
  focus: "#00788a",

  /* Status colors — pair with labels or icons */
  success: "#26734d",
  successSoft: "#eaf5ee",
  warning: "#805c00",
  warningSoft: "#fff4cc",
  error: "#c43d47",
  errorSoft: "#fcebed",
  info: "#00788a",
  infoSoft: "#e3f3f5",
};

export const spacing = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  massive: 48,
  section: 64,
};

export const fontSize = {
  xs: 12,
  sm: 14,
  body: 16,
  lg: 18,
  xl: 20,
  heading: 24,
  title: 28,
  display: 32,
};

// These names require loading the matching font files.
export const fontFamily = {
  regular: "NunitoSans_400Regular",
  medium: "NunitoSans_500Medium",
  semibold: "NunitoSans_600SemiBold",
  bold: "NunitoSans_700Bold",
  extrabold: "NunitoSans_800ExtraBold",
};

export const typography = {
  caption: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  label: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  body: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.body,
    lineHeight: 24,
  },
  button: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize.body,
    lineHeight: 24,
  },
  heading: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize.heading,
    lineHeight: 30,
    letterSpacing: -0.4,
  },
  title: {
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.title,
    lineHeight: 34,
    letterSpacing: -0.5,
  },
};

export const radius = {
  sm: 8,
  input: 12,
  button: 12,
  card: 16,
  lg: 20,
  modal: 24,
  pill: 999,
};

export const layout = {
  screenPadding: spacing.xl,
  contentMaxWidth: 760,
  cardPadding: spacing.lg,
  sectionGap: spacing.xxxl,
  fieldGap: spacing.lg,
  inlineGap: spacing.sm,
  controlHeight: 48,
  minimumTouchTarget: 44,
  iconSize: 24,
  floatingNavClearance: 116,
};

export const theme = {
  colors,
  spacing,
  fontSize,
  fontFamily,
  typography,
  radius,
  layout,
};
