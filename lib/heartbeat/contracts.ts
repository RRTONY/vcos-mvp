// Unsigned contracts for the Heartbeat inbox. No contracts source is wired yet
// (no e-signature or CRM feed), so this reports "not connected" and never invents rows.
export type ContractRow = { id: string; name: string; sentOn: string; owner: string };
export type ContractsState =
  | { connected: false; rows: [] }
  | { connected: true; rows: ContractRow[] };

export async function readContracts(): Promise<ContractsState> {
  return { connected: false, rows: [] };
}
