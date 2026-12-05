"use strict";

// The beat-4 isolate card printed the raw `connector.operation` id, a branch
// select echo ("Type: ID") and the connector's designer help text, which
// spells out other parameters and their enum values.

const fs = require("fs");
const path = require("path");
const R = require("../widget/widgetAssets/js/fsrPbRender.js");

const VIEW = fs.readFileSync(path.join(__dirname, "..", "widget", "view.html"), "utf8");

function actionCardTemplate() {
  const start = VIEW.indexOf("ev.type === 'action_card'");
  const end = VIEW.indexOf("<!--", VIEW.indexOf("class=\"card-body\"", start));
  return VIEW.slice(start, end);
}

describe("action card head", () => {
  const head = actionCardTemplate();
  test("does not print the connector.operation id", () => {
    expect(head).not.toMatch(/\{\{\s*ev\.connector\s*\}\}\s*\.\s*\{\{\s*ev\.operation/);
  });
  test("does not echo the branch select value", () => {
    expect(head).not.toContain("actionCardBranchLabel");
  });
});

describe("param help for the analyst", () => {
  const HELP = "Type of the device whose associate collectors you want to isolate from the network. "
    + "You can choose between ID or Name. If you choose 'ID', then you must specify the following parameter: "
    + "Device IDs: List of device IDs.";
  test("keeps the readable sentence and drops the enum and parameter instructions", () => {
    const m = R.buildAssistantMessage([{
      type: "action_card", id: "c1", connector: "fortinet-fortiedr", operation: "isolate_collector",
      args: { type: "ID" },
      param_schema: [{ name: "type", title: "Type", type: "select", options: ["ID", "Name"], description: HELP }],
    }], { now: () => 1 });
    const f = m.events.find((e) => e.type === "action_card").paramIndex.type;
    expect(f.description).toBe("Type of the device whose associate collectors you want to isolate from the network.");
    expect(f.description).not.toMatch(/choose|must specify|Device IDs/);
  });
});
