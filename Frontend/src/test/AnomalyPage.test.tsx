import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { AnomalyPage } from "../pages/AnomalyPage";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";

vi.mock("../api/client", () => ({api: {anomalyModel: vi.fn(), trainAnomaly: vi.fn(), switchAnomaly: vi.fn(), previewAnomaly: vi.fn()}}));
vi.mock("../auth/AuthContext", () => ({useAuth: vi.fn()}));
const model = {id: 1, enabled: false, algorithm: "categorical-novelty-v1", sample_count: 20, threshold: 3,
  trained_at: "2026-11-01T12:00:00Z", trained_by: 1, training_event_ids: Array.from({length: 20}, (_, i) => i + 1)};
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useAuth).mockReturnValue({user: {id: 1, username: "admin", role: "admin", active: true},
    loading: false, error: "", login: vi.fn(), logout: vi.fn(), reload: vi.fn(), signedOut: vi.fn()});
  vi.mocked(api.anomalyModel).mockResolvedValue({model});
});

it("requires review and valid baseline IDs, then starts a trained model disabled", async () => {
  vi.mocked(api.anomalyModel).mockResolvedValue({model: null});
  vi.mocked(api.trainAnomaly).mockResolvedValue({model});
  render(<AnomalyPage />); const user = userEvent.setup();
  await screen.findByText("No model trained");
  expect(screen.getByRole("button", {name: "Train baseline"})).toBeDisabled();
  await user.type(screen.getByLabelText("Baseline event IDs"), model.training_event_ids.join(","));
  await user.click(screen.getByRole("checkbox"));
  await user.click(screen.getByRole("button", {name: "Train baseline"}));
  await screen.findByText("Model #1 · Disabled");
  expect(api.trainAnomaly).toHaveBeenCalledWith(model.training_event_ids);
});

it("enables the model explicitly and previews without ingestion", async () => {
  vi.mocked(api.switchAnomaly).mockResolvedValue({model: {...model, enabled: true}});
  vi.mocked(api.previewAnomaly).mockResolvedValue({model_id: 1, score: 4, threshold: 3, unusual: true,
    factors: {host: 4}, unseen_features: ["host"]});
  render(<AnomalyPage />); const user = userEvent.setup();
  await user.click(await screen.findByRole("button", {name: "Enable detector"}));
  await screen.findByText("Model #1 · Enabled");
  expect(api.switchAnomaly).toHaveBeenCalledWith(1, true);
  await user.click(screen.getByRole("button", {name: "Preview novelty"}));
  expect(await screen.findByRole("status")).toHaveTextContent("do not assume malicious");
});

it("keeps training controls away from viewers", async () => {
  vi.mocked(useAuth).mockReturnValue({...useAuth(), user: {id: 2, username: "viewer", role: "viewer", active: true}});
  render(<AnomalyPage />);
  await screen.findByText("Model #1 · Disabled");
  expect(screen.queryByRole("button", {name: "Enable detector"})).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Baseline event IDs")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", {name: "Preview novelty"})).not.toBeInTheDocument();
});

it("shows stale model conflicts and preserves the form", async () => {
  vi.mocked(api.switchAnomaly).mockRejectedValue(new Error("The model changed; reload before enabling it"));
  render(<AnomalyPage />); const user = userEvent.setup();
  await user.click(await screen.findByRole("button", {name: "Enable detector"}));
  expect(await screen.findByRole("alert")).toHaveTextContent("reload");
  await waitFor(() => expect(screen.getByRole("button", {name: "Enable detector"})).toBeEnabled());
});
