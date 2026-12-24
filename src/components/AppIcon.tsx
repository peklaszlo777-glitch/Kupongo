import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { StyleProp, TextStyle } from "react-native";

export type AppIconName =
  | "radar"
  | "map"
  | "online"
  | "wallet"
  | "profile"
  | "location"
  | "location-off"
  | "navigate"
  | "refresh"
  | "watch"
  | "card"
  | "camera"
  | "image"
  | "add"
  | "close"
  | "check"
  | "check-circle"
  | "copy"
  | "bookmark"
  | "bookmark-outline"
  | "thumbs-up"
  | "thumbs-down"
  | "external"
  | "store"
  | "mall"
  | "shield"
  | "trash"
  | "edit"
  | "brightness"
  | "bell"
  | "bell-off"
  | "chevron-right"
  | "chevron-down"
  | "chevron-up"
  | "search"
  | "sliders"
  | "warning"
  | "info"
  | "sparkles"
  | "layers"
  | "download"
  | "upload"
  | "globe"
  | "tag"
  | "lock"
  | "phone"
  | "clock"
  | "game"
  | "pause"
  | "play"
  | "chevron-left"
  | "volume-on"
  | "volume-off";

interface AppIconProps {
  name: AppIconName;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}

const IONICON_MAP: Record<
  Exclude<AppIconName, "radar" | "watch" | "bell-off">,
  React.ComponentProps<typeof Ionicons>["name"]
> = {
  map: "map-outline",
  online: "pricetag-outline",
  wallet: "wallet-outline",
  profile: "person-circle-outline",
  location: "location",
  "location-off": "location-outline",
  navigate: "navigate",
  refresh: "refresh",
  card: "card-outline",
  camera: "camera-outline",
  image: "image-outline",
  add: "add",
  close: "close",
  check: "checkmark",
  "check-circle": "checkmark-circle",
  copy: "copy-outline",
  bookmark: "bookmark",
  "bookmark-outline": "bookmark-outline",
  "thumbs-up": "thumbs-up-outline",
  "thumbs-down": "thumbs-down-outline",
  external: "open-outline",
  store: "storefront-outline",
  mall: "business-outline",
  shield: "shield-checkmark-outline",
  trash: "trash-outline",
  edit: "create-outline",
  brightness: "sunny-outline",
  bell: "notifications-outline",
  "chevron-right": "chevron-forward",
  "chevron-left": "chevron-back",
  "chevron-down": "chevron-down",
  "chevron-up": "chevron-up",
  search: "search-outline",
  sliders: "options-outline",
  warning: "warning-outline",
  info: "information-circle-outline",
  sparkles: "sparkles-outline",
  layers: "layers-outline",
  download: "download-outline",
  upload: "cloud-upload-outline",
  globe: "globe-outline",
  tag: "pricetag-outline",
  lock: "lock-closed-outline",
  phone: "phone-portrait-outline",
  clock: "time-outline",
  game: "game-controller-outline",
  pause: "pause",
  play: "play",
  "volume-on": "volume-medium-outline",
  "volume-off": "volume-mute-outline",
};

export const AppIcon: React.FC<AppIconProps> = ({
  name,
  size = 18,
  color = "#F5F5F9",
  style,
}) => {
  if (name === "radar") {
    return <MaterialCommunityIcons name="radar" size={size} color={color} style={style} />;
  }
  if (name === "watch") {
    return <MaterialCommunityIcons name="watch-variant" size={size} color={color} style={style} />;
  }
  if (name === "bell-off") {
    return (
      <Ionicons name="notifications-off-outline" size={size} color={color} style={style} />
    );
  }
  return <Ionicons name={IONICON_MAP[name]} size={size} color={color} style={style} />;
};
