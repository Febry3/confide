import type { Metadata } from "next";
import Storybook from "@/components/design-system/Storybook";

export const metadata: Metadata = {
  title: "Design System",
  description:
    "Confide's living design system and component Storybook: tokens, typography, controls, bento cards, data visualization, motion and dashboard patterns.",
};

export default function DesignSystemPage() {
  return <Storybook />;
}
