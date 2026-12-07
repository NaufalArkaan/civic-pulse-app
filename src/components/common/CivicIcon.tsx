/**
 * Civic Pulse - Unified Minimalist Outline Icon Library
 * Component: CivicIcon
 *
 * Pure geometric React Native vector views — 100% konsisten lintas Android, iOS, & Web
 * tanpa dependency tambahan dan bebas emoji antarmuka.
 */

import React, { memo } from "react";
import { StyleSheet, View } from "react-native";

export type CivicIconName =
  | "map"
  | "report"
  | "folder"
  | "admin"
  | "user"
  | "shield"
  | "edit"
  | "cloud"
  | "lock"
  | "phone"
  | "map-pin"
  | "id-card"
  | "dashboard"
  | "chevron-right"
  | "logout"
  | "refresh"
  | "plus"
  | "more-vertical"
  | "search"
  | "file"
  | "image"
  | "camera"
  | "trash"
  | "eye"
  | "check"
  | "close"
  | "sliders"
  | "locate"
  | "layers"
  | "settings"
  | "clock"
  | "alert"
  | "sort"
  | "chevron-down"
  | "chevron-up"
  | "share";

export interface CivicIconProps {
  name: CivicIconName;
  size?: number;
  color?: string;
  active?: boolean;
  strokeWidth?: number;
}

export const CivicIcon = memo(function CivicIcon({
  name,
  size = 20,
  color = "#64748B",
  active = false,
  strokeWidth = 1.75,
}: CivicIconProps) {
  const s = size;
  const sw = strokeWidth;
  const activeFill = active ? `${color}1C` : "transparent";

  switch (name) {
    case "map":
    case "map-pin":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.58,
              height: s * 0.58,
              borderRadius: s * 0.29,
              borderWidth: sw,
              borderColor: color,
              backgroundColor: activeFill,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: s * 0.16,
                height: s * 0.16,
                borderRadius: s * 0.08,
                backgroundColor: color,
              }}
            />
          </View>
          <View
            style={{
              width: sw,
              height: s * 0.22,
              backgroundColor: color,
              borderRadius: sw / 2,
              marginTop: -1,
            }}
          />
        </View>
      );

    case "report":
    case "file":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.66,
              height: s * 0.8,
              borderRadius: s * 0.14,
              borderWidth: sw,
              borderColor: color,
              backgroundColor: activeFill,
              alignItems: "flex-start",
              justifyContent: "center",
              paddingHorizontal: s * 0.12,
              gap: s * 0.1,
            }}
          >
            <View style={{ width: "100%", height: sw * 0.85, borderRadius: 1, backgroundColor: color }} />
            <View style={{ width: "68%", height: sw * 0.85, borderRadius: 1, backgroundColor: color }} />
          </View>
        </View>
      );

    case "folder":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View style={{ width: s * 0.82, alignItems: "flex-start" }}>
            <View
              style={{
                width: s * 0.34,
                height: s * 0.16,
                borderTopLeftRadius: s * 0.08,
                borderTopRightRadius: s * 0.08,
                borderTopWidth: sw,
                borderLeftWidth: sw,
                borderRightWidth: sw,
                borderColor: color,
                backgroundColor: activeFill,
                marginBottom: -sw,
                zIndex: 1,
              }}
            />
            <View
              style={{
                width: s * 0.82,
                height: s * 0.56,
                borderRadius: s * 0.12,
                borderTopLeftRadius: 2,
                borderWidth: sw,
                borderColor: color,
                backgroundColor: activeFill,
              }}
            />
          </View>
        </View>
      );

    case "shield":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.68,
              height: s * 0.78,
              borderTopLeftRadius: s * 0.12,
              borderTopRightRadius: s * 0.12,
              borderBottomLeftRadius: s * 0.34,
              borderBottomRightRadius: s * 0.34,
              borderWidth: sw,
              borderColor: color,
              backgroundColor: activeFill,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: s * 0.2,
                height: s * 0.2,
                borderRadius: s * 0.1,
                backgroundColor: color,
              }}
            />
          </View>
        </View>
      );

    case "admin":
    case "dashboard":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View style={{ width: s * 0.76, height: s * 0.76, flexDirection: "row", flexWrap: "wrap", gap: s * 0.1 }}>
            <View
              style={{
                width: s * 0.33,
                height: s * 0.33,
                borderRadius: s * 0.08,
                borderWidth: sw,
                borderColor: color,
                backgroundColor: activeFill,
              }}
            />
            <View
              style={{
                width: s * 0.33,
                height: s * 0.33,
                borderRadius: s * 0.08,
                borderWidth: sw,
                borderColor: color,
                backgroundColor: activeFill,
              }}
            />
            <View
              style={{
                width: s * 0.33,
                height: s * 0.33,
                borderRadius: s * 0.08,
                borderWidth: sw,
                borderColor: color,
                backgroundColor: activeFill,
              }}
            />
            <View
              style={{
                width: s * 0.33,
                height: s * 0.33,
                borderRadius: s * 0.08,
                borderWidth: sw,
                borderColor: color,
                backgroundColor: activeFill,
              }}
            />
          </View>
        </View>
      );

    case "user":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.38,
              height: s * 0.38,
              borderRadius: s * 0.19,
              borderWidth: sw,
              borderColor: color,
              backgroundColor: activeFill,
              marginBottom: s * 0.06,
            }}
          />
          <View
            style={{
              width: s * 0.68,
              height: s * 0.3,
              borderTopLeftRadius: s * 0.34,
              borderTopRightRadius: s * 0.34,
              borderTopWidth: sw,
              borderLeftWidth: sw,
              borderRightWidth: sw,
              borderColor: color,
              backgroundColor: activeFill,
            }}
          />
        </View>
      );

    case "edit":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.56,
              height: s * 0.22,
              borderRadius: 2,
              borderWidth: sw,
              borderColor: color,
              transform: [{ rotate: "-45deg" }],
            }}
          />
          <View
            style={{
              position: "absolute",
              bottom: s * 0.16,
              left: s * 0.16,
              width: s * 0.22,
              height: sw,
              backgroundColor: color,
              borderRadius: 1,
            }}
          />
        </View>
      );

    case "cloud":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.44,
              height: s * 0.44,
              borderRadius: s * 0.22,
              borderWidth: sw,
              borderColor: color,
              backgroundColor: "#FFFFFF",
              marginBottom: -s * 0.2,
              zIndex: 1,
            }}
          />
          <View
            style={{
              width: s * 0.82,
              height: s * 0.36,
              borderRadius: s * 0.18,
              borderWidth: sw,
              borderColor: color,
              backgroundColor: activeFill === "transparent" ? "#FFFFFF" : activeFill,
            }}
          />
        </View>
      );

    case "lock":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.4,
              height: s * 0.3,
              borderTopLeftRadius: s * 0.2,
              borderTopRightRadius: s * 0.2,
              borderTopWidth: sw,
              borderLeftWidth: sw,
              borderRightWidth: sw,
              borderColor: color,
              marginBottom: -1,
            }}
          />
          <View
            style={{
              width: s * 0.64,
              height: s * 0.46,
              borderRadius: s * 0.1,
              borderWidth: sw,
              borderColor: color,
              backgroundColor: activeFill,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: sw,
                height: s * 0.14,
                borderRadius: 1,
                backgroundColor: color,
              }}
            />
          </View>
        </View>
      );

    case "phone":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.54,
              height: s * 0.82,
              borderRadius: s * 0.12,
              borderWidth: sw,
              borderColor: color,
              alignItems: "center",
              justifyContent: "flex-end",
              paddingBottom: s * 0.1,
            }}
          >
            <View
              style={{
                width: s * 0.14,
                height: sw,
                borderRadius: 1,
                backgroundColor: color,
              }}
            />
          </View>
        </View>
      );

    case "id-card":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.84,
              height: s * 0.58,
              borderRadius: s * 0.1,
              borderWidth: sw,
              borderColor: color,
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: s * 0.1,
              gap: s * 0.1,
            }}
          >
            <View
              style={{
                width: s * 0.2,
                height: s * 0.2,
                borderRadius: s * 0.1,
                borderWidth: sw * 0.85,
                borderColor: color,
              }}
            />
            <View style={{ flex: 1, gap: s * 0.08 }}>
              <View style={{ height: sw * 0.85, backgroundColor: color, borderRadius: 1 }} />
              <View style={{ height: sw * 0.85, width: "70%", backgroundColor: color, borderRadius: 1 }} />
            </View>
          </View>
        </View>
      );

    case "chevron-right":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.34,
              height: s * 0.34,
              borderTopWidth: sw,
              borderRightWidth: sw,
              borderColor: color,
              transform: [{ rotate: "45deg" }],
              marginLeft: -s * 0.1,
            }}
          />
        </View>
      );

    case "logout":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View
              style={{
                width: s * 0.42,
                height: s * 0.7,
                borderTopLeftRadius: s * 0.1,
                borderBottomLeftRadius: s * 0.1,
                borderTopWidth: sw,
                borderBottomWidth: sw,
                borderLeftWidth: sw,
                borderColor: color,
              }}
            />
            <View
              style={{
                width: s * 0.34,
                height: sw,
                backgroundColor: color,
                marginLeft: -s * 0.12,
              }}
            />
            <View
              style={{
                width: s * 0.22,
                height: s * 0.22,
                borderTopWidth: sw,
                borderRightWidth: sw,
                borderColor: color,
                transform: [{ rotate: "45deg" }],
                marginLeft: -s * 0.16,
              }}
            />
          </View>
        </View>
      );

    case "refresh":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.72,
              height: s * 0.72,
              borderRadius: s * 0.36,
              borderWidth: sw,
              borderColor: color,
              borderRightColor: "transparent",
              transform: [{ rotate: "-35deg" }],
            }}
          />
          <View
            style={{
              position: "absolute",
              top: s * 0.14,
              right: s * 0.14,
              width: s * 0.22,
              height: s * 0.22,
              borderTopWidth: sw,
              borderRightWidth: sw,
              borderColor: color,
              transform: [{ rotate: "30deg" }],
            }}
          />
        </View>
      );

    case "plus":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              position: "absolute",
              width: s * 0.62,
              height: sw,
              borderRadius: sw / 2,
              backgroundColor: color,
            }}
          />
          <View
            style={{
              position: "absolute",
              width: sw,
              height: s * 0.62,
              borderRadius: sw / 2,
              backgroundColor: color,
            }}
          />
        </View>
      );

    case "close":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              position: "absolute",
              width: s * 0.62,
              height: sw,
              borderRadius: sw / 2,
              backgroundColor: color,
              transform: [{ rotate: "45deg" }],
            }}
          />
          <View
            style={{
              position: "absolute",
              width: s * 0.62,
              height: sw,
              borderRadius: sw / 2,
              backgroundColor: color,
              transform: [{ rotate: "-45deg" }],
            }}
          />
        </View>
      );

    case "more-vertical":
      return (
        <View style={[styles.box, { width: s, height: s, gap: s * 0.12 }]}>
          <View style={{ width: s * 0.15, height: s * 0.15, borderRadius: s * 0.08, backgroundColor: color }} />
          <View style={{ width: s * 0.15, height: s * 0.15, borderRadius: s * 0.08, backgroundColor: color }} />
          <View style={{ width: s * 0.15, height: s * 0.15, borderRadius: s * 0.08, backgroundColor: color }} />
        </View>
      );

    case "search":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.56,
              height: s * 0.56,
              borderRadius: s * 0.28,
              borderWidth: sw,
              borderColor: color,
              marginLeft: -s * 0.1,
              marginTop: -s * 0.1,
            }}
          />
          <View
            style={{
              position: "absolute",
              bottom: s * 0.14,
              right: s * 0.14,
              width: s * 0.28,
              height: sw,
              borderRadius: sw / 2,
              backgroundColor: color,
              transform: [{ rotate: "45deg" }],
            }}
          />
        </View>
      );

    case "image":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.8,
              height: s * 0.68,
              borderRadius: s * 0.12,
              borderWidth: sw,
              borderColor: color,
              overflow: "hidden",
              justifyContent: "flex-end",
            }}
          >
            <View
              style={{
                position: "absolute",
                top: s * 0.12,
                left: s * 0.14,
                width: s * 0.14,
                height: s * 0.14,
                borderRadius: s * 0.07,
                backgroundColor: color,
              }}
            />
            <View
              style={{
                width: s * 0.5,
                height: s * 0.5,
                borderTopWidth: sw,
                borderLeftWidth: sw,
                borderColor: color,
                transform: [{ rotate: "45deg" }],
                marginBottom: -s * 0.3,
                marginLeft: s * 0.14,
              }}
            />
          </View>
        </View>
      );

    case "camera":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.3,
              height: s * 0.12,
              borderTopLeftRadius: 3,
              borderTopRightRadius: 3,
              borderTopWidth: sw,
              borderLeftWidth: sw,
              borderRightWidth: sw,
              borderColor: color,
              marginBottom: -1,
            }}
          />
          <View
            style={{
              width: s * 0.8,
              height: s * 0.54,
              borderRadius: s * 0.12,
              borderWidth: sw,
              borderColor: color,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: s * 0.26,
                height: s * 0.26,
                borderRadius: s * 0.13,
                borderWidth: sw,
                borderColor: color,
              }}
            />
          </View>
        </View>
      );

    case "trash":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View style={{ width: s * 0.3, height: sw, backgroundColor: color, borderRadius: 1, marginBottom: 1.5 }} />
          <View style={{ width: s * 0.72, height: sw, backgroundColor: color, borderRadius: 1, marginBottom: 1.5 }} />
          <View
            style={{
              width: s * 0.56,
              height: s * 0.52,
              borderBottomLeftRadius: s * 0.1,
              borderBottomRightRadius: s * 0.1,
              borderBottomWidth: sw,
              borderLeftWidth: sw,
              borderRightWidth: sw,
              borderColor: color,
            }}
          />
        </View>
      );

    case "eye":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.84,
              height: s * 0.48,
              borderRadius: s * 0.24,
              borderWidth: sw,
              borderColor: color,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: s * 0.2,
                height: s * 0.2,
                borderRadius: s * 0.1,
                backgroundColor: color,
              }}
            />
          </View>
        </View>
      );

    case "check":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.52,
              height: s * 0.28,
              borderLeftWidth: sw,
              borderBottomWidth: sw,
              borderColor: color,
              transform: [{ rotate: "-45deg" }],
              marginTop: -s * 0.08,
            }}
          />
        </View>
      );

    case "sliders":
      return (
        <View style={[styles.box, { width: s, height: s, gap: s * 0.16 }]}>
          <View style={{ width: s * 0.78, height: sw, backgroundColor: color, borderRadius: sw / 2, justifyContent: "center" }}>
            <View
              style={{
                position: "absolute",
                left: s * 0.14,
                width: s * 0.22,
                height: s * 0.22,
                borderRadius: s * 0.11,
                borderWidth: sw,
                borderColor: color,
                backgroundColor: "#FFFFFF",
              }}
            />
          </View>
          <View style={{ width: s * 0.78, height: sw, backgroundColor: color, borderRadius: sw / 2, justifyContent: "center" }}>
            <View
              style={{
                position: "absolute",
                right: s * 0.14,
                width: s * 0.22,
                height: s * 0.22,
                borderRadius: s * 0.11,
                borderWidth: sw,
                borderColor: color,
                backgroundColor: "#FFFFFF",
              }}
            />
          </View>
          <View style={{ width: s * 0.78, height: sw, backgroundColor: color, borderRadius: sw / 2, justifyContent: "center" }}>
            <View
              style={{
                position: "absolute",
                left: s * 0.34,
                width: s * 0.22,
                height: s * 0.22,
                borderRadius: s * 0.11,
                borderWidth: sw,
                borderColor: color,
                backgroundColor: "#FFFFFF",
              }}
            />
          </View>
        </View>
      );

    case "locate":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.58,
              height: s * 0.58,
              borderRadius: s * 0.29,
              borderWidth: sw,
              borderColor: color,
              backgroundColor: activeFill,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: s * 0.18,
                height: s * 0.18,
                borderRadius: s * 0.09,
                backgroundColor: color,
              }}
            />
          </View>
          <View style={{ position: "absolute", top: s * 0.05, width: sw, height: s * 0.17, borderRadius: sw / 2, backgroundColor: color }} />
          <View style={{ position: "absolute", bottom: s * 0.05, width: sw, height: s * 0.17, borderRadius: sw / 2, backgroundColor: color }} />
          <View style={{ position: "absolute", left: s * 0.05, height: sw, width: s * 0.17, borderRadius: sw / 2, backgroundColor: color }} />
          <View style={{ position: "absolute", right: s * 0.05, height: sw, width: s * 0.17, borderRadius: sw / 2, backgroundColor: color }} />
        </View>
      );

    case "layers":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.52,
              height: s * 0.52,
              borderWidth: sw,
              borderColor: color,
              borderRadius: s * 0.08,
              backgroundColor: activeFill,
              transform: [{ rotate: "45deg" }, { scaleY: 0.65 }],
              marginTop: -s * 0.18,
            }}
          />
          <View
            style={{
              position: "absolute",
              bottom: s * 0.22,
              width: s * 0.62,
              height: s * 0.2,
              borderBottomWidth: sw,
              borderLeftWidth: sw,
              borderRightWidth: sw,
              borderColor: color,
              borderBottomLeftRadius: s * 0.14,
              borderBottomRightRadius: s * 0.14,
            }}
          />
        </View>
      );

    case "settings":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.62,
              height: s * 0.62,
              borderRadius: s * 0.31,
              borderWidth: sw,
              borderColor: color,
              backgroundColor: activeFill,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: s * 0.2,
                height: s * 0.2,
                borderRadius: s * 0.1,
                borderWidth: sw * 0.9,
                borderColor: color,
              }}
            />
          </View>
          <View style={{ position: "absolute", top: s * 0.07, width: sw * 1.15, height: s * 0.14, borderRadius: 1, backgroundColor: color }} />
          <View style={{ position: "absolute", bottom: s * 0.07, width: sw * 1.15, height: s * 0.14, borderRadius: 1, backgroundColor: color }} />
          <View style={{ position: "absolute", left: s * 0.07, height: sw * 1.15, width: s * 0.14, borderRadius: 1, backgroundColor: color }} />
          <View style={{ position: "absolute", right: s * 0.07, height: sw * 1.15, width: s * 0.14, borderRadius: 1, backgroundColor: color }} />
        </View>
      );

    case "clock":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.78,
              height: s * 0.78,
              borderRadius: s * 0.39,
              borderWidth: sw,
              borderColor: color,
              backgroundColor: activeFill,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                position: "absolute",
                top: s * 0.14,
                width: sw * 0.9,
                height: s * 0.22,
                borderRadius: sw / 2,
                backgroundColor: color,
              }}
            />
            <View
              style={{
                position: "absolute",
                right: s * 0.16,
                width: s * 0.2,
                height: sw * 0.9,
                borderRadius: sw / 2,
                backgroundColor: color,
              }}
            />
          </View>
        </View>
      );

    case "alert":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.8,
              height: s * 0.8,
              borderRadius: s * 0.4,
              borderWidth: sw,
              borderColor: color,
              backgroundColor: activeFill,
              alignItems: "center",
              justifyContent: "center",
              gap: s * 0.08,
            }}
          >
            <View
              style={{
                width: sw,
                height: s * 0.26,
                borderRadius: sw / 2,
                backgroundColor: color,
              }}
            />
            <View
              style={{
                width: sw * 1.15,
                height: sw * 1.15,
                borderRadius: sw * 0.6,
                backgroundColor: color,
              }}
            />
          </View>
        </View>
      );

    case "sort":
      return (
        <View style={[styles.box, { width: s, height: s, alignItems: "flex-start", paddingLeft: s * 0.14, gap: s * 0.14 }]}>
          <View style={{ width: s * 0.72, height: sw, borderRadius: sw / 2, backgroundColor: color }} />
          <View style={{ width: s * 0.5, height: sw, borderRadius: sw / 2, backgroundColor: color }} />
          <View style={{ width: s * 0.3, height: sw, borderRadius: sw / 2, backgroundColor: color }} />
        </View>
      );

    case "chevron-down":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.34,
              height: s * 0.34,
              borderBottomWidth: sw,
              borderRightWidth: sw,
              borderColor: color,
              transform: [{ rotate: "45deg" }],
              marginTop: -s * 0.1,
            }}
          />
        </View>
      );

    case "chevron-up":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.34,
              height: s * 0.34,
              borderTopWidth: sw,
              borderLeftWidth: sw,
              borderColor: color,
              transform: [{ rotate: "45deg" }],
              marginTop: s * 0.1,
            }}
          />
        </View>
      );

    case "share":
      return (
        <View style={[styles.box, { width: s, height: s }]}>
          <View
            style={{
              width: s * 0.66,
              height: s * 0.42,
              borderBottomLeftRadius: s * 0.1,
              borderBottomRightRadius: s * 0.1,
              borderBottomWidth: sw,
              borderLeftWidth: sw,
              borderRightWidth: sw,
              borderColor: color,
              marginTop: s * 0.24,
            }}
          />
          <View
            style={{
              position: "absolute",
              top: s * 0.16,
              width: sw,
              height: s * 0.42,
              borderRadius: sw / 2,
              backgroundColor: color,
            }}
          />
          <View
            style={{
              position: "absolute",
              top: s * 0.14,
              width: s * 0.26,
              height: s * 0.26,
              borderTopWidth: sw,
              borderLeftWidth: sw,
              borderColor: color,
              transform: [{ rotate: "45deg" }],
            }}
          />
        </View>
      );

    default:
      return <View style={[styles.box, { width: s, height: s }]} />;
  }
});

const styles = StyleSheet.create({
  box: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
});
