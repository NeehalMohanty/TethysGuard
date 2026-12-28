import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { api } from "../api/client";
import { DashboardPage } from "../pages/DashboardPage";
import { LiveContext } from "../live/LiveContext";

vi.mock("../api/client", () => ({api: {dashboard:vi.fn(), alerts:vi.fn(), events:vi.fn(), health:vi.fn()}}));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.dashboard).mockResolvedValue({total_events:200,total_alerts:0,alert_status:{open:0,investigating:0,resolved:0},severity:{critical:0,high:0,medium:0,low:0}});
  vi.mocked(api.events).mockResolvedValue({events:[],total:200,count:0,limit:100,offset:0});
  vi.mocked(api.alerts).mockResolvedValue({alerts:[],total:0,count:0,limit:100,offset:0});
  vi.mocked(api.health).mockResolvedValue({status:"healthy",database:"connected"});
});
function show() {
  return render(<MemoryRouter><LiveContext.Provider value={{revision:0,status:"Live",reconnect:vi.fn()}}><DashboardPage /></LiveContext.Provider></MemoryRouter>);
}
it("shows global totals and explicitly scopes the sampled analytics", async () => {
  show();
  await screen.findByRole("heading",{name:"Security overview"});
  expect(screen.getByText(/latest 0 of 200 events/)).toBeInTheDocument();
  expect(screen.getByText("No event activity available")).toBeInTheDocument();
  expect(screen.getByText("No alerts to classify")).toBeInTheDocument();
  expect(api.alerts).toHaveBeenCalledWith({limit:5,status:"open",sort_by:"priority",sort_order:"desc"});
  expect(api.alerts).toHaveBeenCalledWith({limit:5,status:"investigating",sort_by:"priority",sort_order:"desc"});
});
it("retains previous data and exposes a failed refresh", async () => {
  show();
  await screen.findByRole("heading",{name:"Security overview"});
  vi.mocked(api.dashboard).mockRejectedValueOnce(new Error("Service offline"));
  await userEvent.click(screen.getByRole("button",{name:"Refresh overview"}));
  expect(await screen.findByRole("alert")).toHaveTextContent("Displaying previously loaded data");
  expect(screen.getByRole("heading",{name:"Security overview"})).toBeInTheDocument();
});
it("does not equate a connected notification stream with API health", async () => {
  vi.mocked(api.health).mockResolvedValue({status:"healthy",database:"disconnected"});
  show();
  expect(await screen.findByText("API degraded")).toBeInTheDocument();
  expect(screen.getByText("Updates: Live")).toBeInTheDocument();
});
