import React from "react";
import { ScreenFrame } from "../components/Kit";
import { Callout } from "../components/Kit";
import { Recording } from "../components/Kit";

export const ENTRY = {
  signInClick: 106,
  loginReady: 112,
  demoMakerClick: 346,
  dashboardReady: 577,
  payrollRunClick: 629,
  employerReady: 632,
};

export const SCENE_CUES = {
  landingClick: ENTRY.signInClick,
  loginIn: ENTRY.loginReady,
  demoMakerClick: ENTRY.demoMakerClick,
  employerIn: ENTRY.employerReady,
};

export const EntryScene: React.FC = () => (
  <ScreenFrame>
    <Recording src="recordings/entry.mp4" />
    <Callout
      startFrame={118}
      endFrame={544}
      eyebrow="Role-based controls"
      title="Maker / Checker / Auditor"
      body="Finance admin · MPC approver · Read-only auditor"
      x={96}
      y={806}
      width={652}
    />
    <Callout
      startFrame={682}
      endFrame={840}
      eyebrow="Signed in as Finance Admin"
      title="Run global payroll in minutes"
      body="Maker-checker controls right out of the box"
      x={1160}
      y={764}
      width={620}
      accent="#047857"
    />
  </ScreenFrame>
);
