import json
import os
import requests
from typing import List, Dict, Any, Optional
from dataclasses import dataclass


class KeyholePolicyViolationError(Exception):
    """Raised when Keyhole Midnight Policy Gate, Nullifier Guard, or Kill Switch blocks an action."""
    def __init__(self, message: str, status_code: int = 403, details: Optional[Dict[str, Any]] = None):
        super().__init__(message)
        self.status_code = status_code
        self.details = details or {}


@dataclass
class KeyholeProof:
    proof_id: str
    contract_address: Optional[str]
    authorize_tx_id: Optional[str]
    audit_tx_id: Optional[str]
    midnight_tx_id: Optional[str]
    nullifier: Optional[str]
    disclosure_claim: Optional[str]
    block_height: Optional[int]
    compliance_verified: bool
    policy_commitment: str
    response_commitment: str
    latency_ms: float
    prover_engine: str
    redacted_payload_hash: Optional[str] = None
    compliance_tag: Optional[str] = None
    policy_id: Optional[str] = None


@dataclass
class KeyholeRecord:
    data: List[Dict[str, Any]]
    proof: KeyholeProof
    connection_id: str
    redacted_fields_count: int


@dataclass
class DisclosureVerificationResult:
    verified: bool
    block_height: Optional[int]
    contract_address: Optional[str]
    on_chain_claim: Optional[str]
    raw_payload_disclosed: bool


class KeyholeShield:
    """
    Universal Zero-Knowledge Drop-in Perimeter for AI Agents.
    Gates reads and mutations on Midnight Compact ZK proof settlement before upstream execution.
    """
    def __init__(
        self,
        gateway_url: Optional[str] = None,
        api_key: Optional[str] = None,
        timeout_seconds: int = 60
    ):
        resolved_url = gateway_url or os.environ.get("KEYHOLE_GATEWAY_URL") or "http://127.0.0.1:4000"
        self.gateway_url = resolved_url.rstrip("/")
        self.api_key = api_key or os.environ.get("KEYHOLE_API_KEY")
        self.timeout = timeout_seconds
        self.session = requests.Session()
        if self.api_key:
            self.session.headers.update({"Authorization": f"Bearer {self.api_key}"})

    def _parse_proof(self, proof_data: Dict[str, Any]) -> KeyholeProof:
        if not proof_data:
            raise KeyholePolicyViolationError(
                "Gateway response omitted required Midnight proof telemetry",
                status_code=502,
            )
        verified = bool(proof_data.get("isCompliant", proof_data.get("complianceVerified", False)))
        authorize_tx_id = proof_data.get("authorizeTxId")
        audit_tx_id = proof_data.get("auditTxId")
        midnight_tx_id = proof_data.get("midnightTxId") or audit_tx_id or authorize_tx_id
        return KeyholeProof(
            proof_id=str(proof_data.get("proofId") or ""),
            contract_address=proof_data.get("contractAddress"),
            authorize_tx_id=authorize_tx_id,
            audit_tx_id=audit_tx_id,
            midnight_tx_id=midnight_tx_id,
            nullifier=proof_data.get("nullifier"),
            disclosure_claim=proof_data.get("disclosureClaim"),
            block_height=proof_data.get("blockHeight"),
            compliance_verified=verified,
            policy_commitment=str(proof_data.get("policyCommitment") or ""),
            response_commitment=str(proof_data.get("responseCommitment") or ""),
            latency_ms=float(proof_data.get("proverLatencyMs") or 0.0),
            prover_engine=str(proof_data.get("proverEngine") or ""),
            redacted_payload_hash=proof_data.get("redactedPayloadHash"),
            compliance_tag=proof_data.get("complianceTag"),
            policy_id=proof_data.get("policyId"),
        )

    def execute_query(
        self,
        prompt: str,
        connection_id: str = "auto",
        model: Optional[str] = None,
        nonce: Optional[str] = None,
        action_cost: Optional[int] = None,
        operation: Optional[str] = None,
        payload: Optional[Dict[str, Any]] = None,
        requested_fields: Optional[List[str]] = None,
    ) -> KeyholeRecord:
        """
        Executes a causal Midnight-gated query or mutation through POST /api/agent/run.
        """
        url = f"{self.gateway_url}/api/agent/run"
        body: Dict[str, Any] = {
            "connectionId": connection_id,
            "prompt": prompt,
        }
        if model is not None:
            body["model"] = model
        if nonce is not None:
            body["nonce"] = nonce
        if action_cost is not None:
            body["actionCost"] = action_cost
        if operation is not None:
            body["operation"] = operation
        if payload is not None:
            body["payload"] = payload
        if requested_fields is not None:
            body["requestedFields"] = requested_fields

        try:
            response = self.session.post(url, json=body, timeout=self.timeout)
            data = response.json()

            if response.status_code == 423:
                raise KeyholePolicyViolationError(
                    f"Kill switch or canary quarantine triggered (HTTP 423): {data.get('error')}",
                    status_code=423,
                    details=data,
                )
            elif response.status_code >= 400 or not data.get("success"):
                raise KeyholePolicyViolationError(
                    f"KEYHOLE POLICY BLOCKED (HTTP {response.status_code}): {data.get('error', 'Query violates privacy policy')}",
                    status_code=response.status_code,
                    details=data,
                )

            proof = self._parse_proof(data.get("proof", {}))
            records = data.get("records") if isinstance(data.get("records"), list) else data.get("data", [])
            return KeyholeRecord(
                data=records,
                proof=proof,
                connection_id=str(data.get("connectionId") or connection_id),
                redacted_fields_count=len(data.get("redactedFields", [])),
            )
        except requests.exceptions.RequestException as e:
            raise KeyholePolicyViolationError(f"Gateway Communication Error: {str(e)}", status_code=503)

    def query(
        self,
        connection_id: str,
        requested_fields: List[str],
        params: Optional[Dict[str, Any]] = None,
        nonce: Optional[str] = None,
        action_cost: Optional[int] = None,
    ) -> KeyholeRecord:
        """
        Executes a structured field-level query against POST /api/query.
        """
        url = f"{self.gateway_url}/api/query"
        payload: Dict[str, Any] = {
            "connectionId": connection_id,
            "requestedFields": requested_fields,
            "params": params or {},
        }
        if nonce is not None:
            payload["nonce"] = nonce
        if action_cost is not None:
            payload["actionCost"] = action_cost

        try:
            response = self.session.post(url, json=payload, timeout=self.timeout)
            data = response.json()

            if response.status_code == 423:
                raise KeyholePolicyViolationError(
                    f"Kill switch or canary quarantine triggered (HTTP 423): {data.get('error')}",
                    status_code=423,
                    details=data,
                )
            elif response.status_code >= 400 or not data.get("success"):
                raise KeyholePolicyViolationError(
                    f"KEYHOLE POLICY BLOCKED (HTTP {response.status_code}): {data.get('error', 'Query violates privacy policy')}",
                    status_code=response.status_code,
                    details=data,
                )

            proof = self._parse_proof(data.get("proof", {}))
            records = data.get("data") if isinstance(data.get("data"), list) else data.get("records", [])
            return KeyholeRecord(
                data=records,
                proof=proof,
                connection_id=str(data.get("connectionId") or connection_id),
                redacted_fields_count=len(data.get("redactedFields", [])),
            )
        except requests.exceptions.RequestException as e:
            raise KeyholePolicyViolationError(f"Gateway Communication Error: {str(e)}", status_code=503)

    def mutate(
        self,
        connection_id: str,
        operation: str,
        payload: Dict[str, Any],
        requested_fields: Optional[List[str]] = None,
        table: Optional[str] = None,
        nonce: Optional[str] = None,
        action_cost: Optional[int] = None,
    ) -> KeyholeRecord:
        """
        Executes a Midnight-gated state mutation against POST /api/mutate.
        """
        url = f"{self.gateway_url}/api/mutate"
        body: Dict[str, Any] = {
            "connectionId": connection_id,
            "operation": operation,
            "payload": payload,
        }
        if requested_fields is not None:
            body["requestedFields"] = requested_fields
        if table is not None:
            body["table"] = table
        if nonce is not None:
            body["nonce"] = nonce
        if action_cost is not None:
            body["actionCost"] = action_cost

        try:
            response = self.session.post(url, json=body, timeout=self.timeout)
            data = response.json()

            if response.status_code == 423:
                raise KeyholePolicyViolationError(
                    f"Kill switch or canary quarantine triggered (HTTP 423): {data.get('error')}",
                    status_code=423,
                    details=data,
                )
            elif response.status_code >= 400 or not data.get("success"):
                raise KeyholePolicyViolationError(
                    f"KEYHOLE MUTATION BLOCKED (HTTP {response.status_code}): {data.get('error', 'Mutation violates privacy policy')}",
                    status_code=response.status_code,
                    details=data,
                )

            proof = self._parse_proof(data.get("proof", {}))
            records = data.get("data") if isinstance(data.get("data"), list) else data.get("records", [])
            return KeyholeRecord(
                data=records,
                proof=proof,
                connection_id=str(data.get("connectionId") or connection_id),
                redacted_fields_count=len(data.get("redactedFields", [])),
            )
        except requests.exceptions.RequestException as e:
            raise KeyholePolicyViolationError(f"Gateway Communication Error: {str(e)}", status_code=503)

    def verify_disclosure(
        self,
        nullifier: str,
        compliance_tag: str,
        redacted_payload_hash: str,
    ) -> DisclosureVerificationResult:
        """
        Verifies a selective-disclosure claim against the live Midnight indexer via POST /api/audit/verify-disclosure.
        """
        url = f"{self.gateway_url}/api/audit/verify-disclosure"
        payload = {
            "nullifier": nullifier,
            "complianceTag": compliance_tag,
            "redactedPayloadHash": redacted_payload_hash,
        }
        try:
            response = self.session.post(url, json=payload, timeout=self.timeout)
            data = response.json()
            if response.status_code >= 400:
                raise KeyholePolicyViolationError(
                    f"Disclosure verification failed (HTTP {response.status_code}): {data.get('error', 'Rejected')}",
                    status_code=response.status_code,
                    details=data,
                )
            return DisclosureVerificationResult(
                verified=bool(data.get("verified", False)),
                block_height=data.get("blockHeight"),
                contract_address=data.get("contractAddress"),
                on_chain_claim=data.get("onChainClaim"),
                raw_payload_disclosed=bool(data.get("rawPayloadDisclosed", False)),
            )
        except requests.exceptions.RequestException as e:
            raise KeyholePolicyViolationError(f"Gateway Communication Error: {str(e)}", status_code=503)

    def get_tools(self, connectors: Optional[List[str]] = None) -> List[Any]:
        """
        Returns ready-to-use shielded tools compatible with CrewAI and LangChain.
        """
        tools = []
        target_connectors = connectors or ["gmail", "m365", "slack", "github", "postgres", "salesforce", "notion"]

        for conn in target_connectors:
            def create_tool_func(connector_id=conn):
                def tool_func(query: str) -> str:
                    result = self.execute_query(prompt=query, connection_id=connector_id)
                    return json.dumps({
                        "verified_data": result.data,
                        "midnight_zk_proof": result.proof.proof_id,
                        "authorize_tx_id": result.proof.authorize_tx_id,
                        "audit_tx_id": result.proof.audit_tx_id,
                        "nullifier": result.proof.nullifier,
                        "contract_address": result.proof.contract_address,
                        "compliance_verified": result.proof.compliance_verified,
                    })
                tool_func.__name__ = f"query_{connector_id}"
                tool_func.__doc__ = (
                    f"Shielded Zero-Knowledge accessor for {connector_id}. "
                    "Gated by Midnight Compact proofs before upstream access."
                )
                return tool_func

            try:
                from crewai.tools import tool
                shielded_tool = tool(f"query_{conn}")(create_tool_func(conn))
                tools.append(shielded_tool)
            except ImportError:
                tools.append(create_tool_func(conn))

        return tools
