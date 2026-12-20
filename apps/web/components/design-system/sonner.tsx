"use client";

import { Toaster, toast } from "sonner";
import type { ToasterProps, ToastClassnames } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  AlertCircleIcon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  InformationCircleIcon,
  Loading03Icon,
} from "@hugeicons/core-free-icons";

const sonnerClassNames: ToastClassnames = {
  toast: "ds-sonner-toast",
  title: "ds-sonner-title",
  description: "ds-sonner-description",
  actionButton: "ds-sonner-action",
  cancelButton: "ds-sonner-cancel",
  closeButton: "ds-sonner-close",
  icon: "ds-sonner-icon",
};

export function DesignSystemToaster(props: ToasterProps) {
  return (
    <Toaster
      theme="light"
      position="top-right"
      gap={10}
      offset={{ top: 24, right: 24 }}
      mobileOffset={{ top: 16, left: 16, right: 16 }}
      duration={4200}
      visibleToasts={3}
      closeButton
      containerAriaLabel="Notifications"
      icons={{
        success: (
          <HugeiconsIcon
            icon={CheckmarkCircle02Icon}
            size={18}
            color="currentColor"
            strokeWidth={1.8}
            aria-hidden="true"
          />
        ),
        info: (
          <HugeiconsIcon
            icon={InformationCircleIcon}
            size={18}
            color="currentColor"
            strokeWidth={1.8}
            aria-hidden="true"
          />
        ),
        warning: (
          <HugeiconsIcon icon={Alert02Icon} size={18} color="currentColor" strokeWidth={1.8} aria-hidden="true" />
        ),
        error: (
          <HugeiconsIcon icon={AlertCircleIcon} size={18} color="currentColor" strokeWidth={1.8} aria-hidden="true" />
        ),
        loading: (
          <HugeiconsIcon
            icon={Loading03Icon}
            size={18}
            color="currentColor"
            strokeWidth={2}
            className="animate-spin"
            aria-hidden="true"
          />
        ),
        close: (
          <HugeiconsIcon icon={Cancel01Icon} size={12} color="currentColor" strokeWidth={2} aria-hidden="true" />
        ),
      }}
      toastOptions={{
        unstyled: true,
        classNames: sonnerClassNames,
      }}
      {...props}
    />
  );
}

export { toast };
