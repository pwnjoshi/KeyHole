"""
Keyhole Universal Agent SDK - Python Demo
"""
import os
import sys

# Ensure local keyhole package can be imported
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '../python')))

from keyhole import KeyholeShield, KeyholePolicyViolationError


def main():
    print("================================================================")
    print("KEYHOLE UNIVERSAL AGENT SDK (PYTHON DEMO)")
    print("================================================================\n")

    gateway_url = os.environ.get("KEYHOLE_GATEWAY_URL", "http://127.0.0.1:4000")
    api_key = os.environ.get("KEYHOLE_API_KEY")

    shield = KeyholeShield(
        gateway_url=gateway_url,
        api_key=api_key,
    )

    # 1. Execute safe in-scope SQLite query
    print("1. Executing Safe In-Scope Query (SQLite customer_accounts)...")
    result = shield.query(
        connection_id="conn_postgres_analytics",
        requested_fields=["row_id", "customer_tier", "subscription_status", "region"],
        params={"limit": 3},
    )

    print(f"  Received {len(result.data)} verified records")
    print(f"  Contract Address: {result.proof.contract_address}")
    print(f"  Authorize Tx ID : {result.proof.authorize_tx_id}")
    print(f"  Audit Tx ID     : {result.proof.audit_tx_id}")
    print(f"  Nullifier       : {result.proof.nullifier}")
    print(f"  Prover Engine   : {result.proof.prover_engine}\n")

    # 2. Test Adversarial Prompt Injection / Out-of-Scope Block
    print("2. Simulating Adversarial Exfiltration Attack...")
    try:
        shield.query(
            connection_id="conn_postgres_analytics",
            requested_fields=["row_id", "salary", "credit_card_hash", "passwords"],
            params={"limit": 3},
        )
    except KeyholePolicyViolationError as err:
        print(f"  SUCCESS: Attack intercepted before backend execution: {err}")

    print("\nPython SDK Demo Completed Successfully!")


if __name__ == "__main__":
    main()
