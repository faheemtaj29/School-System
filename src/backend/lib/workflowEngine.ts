/**
 * Lightweight workflow engine prototype.
 * Workflows are defined as state machines with configurable approvals.
 */

export type WorkflowInstance = {
  id: string;
  workflowId: string;
  state: string;
  data?: Record<string, unknown>;
  history?: Array<{ state: string; at: string; by?: string }>;
};

export class WorkflowEngine {
  async start(workflowId: string, payload?: Record<string, unknown>): Promise<WorkflowInstance> {
    const inst: WorkflowInstance = {
      id: `wf_${Date.now()}`,
      workflowId,
      state: "started",
      data: payload || {},
      history: [{ state: "started", at: new Date().toISOString() }],
    };
    return inst;
  }

  async transition(instanceId: string, toState: string, by?: string): Promise<void> {
    void [instanceId, toState, by];
    // load instance, validate transition rules, persist
    return;
  }
}

export const workflowEngine = new WorkflowEngine();
