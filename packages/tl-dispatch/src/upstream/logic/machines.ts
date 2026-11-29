// Upstream's reading of machines: the machines the agent registry names, one machine's tmux
// servers, sessions and windows, how old its drawing is, the `?window=` value that picks a
// window, and the tmux layout string a window is drawn from.
export {
  chosenWindowId,
  type MachineDrawingAge,
  type MachineGrouping,
  type MachinePane,
  type MachineSummary,
  type MachineTmuxServer,
  type MachineWindow,
  machineDrawingAge,
  machineGrouping,
  machineList,
  serverKey,
  sessionCountSentence,
  windowChoice,
} from "@upstream-dispatch/features/machines/machine-model";
export {
  parseTmuxLayout,
  type TmuxLayout,
  type TmuxLayoutPane,
} from "@upstream-dispatch/features/machines/tmux-layout";
