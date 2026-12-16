import sys
import json
from main import secret_value_puller, get_plaid_client

# Points every item in plaid-item-map at the given webhook URL.
# Usage: python set_webhook.py https://REGION-PROJECT_ID.cloudfunctions.net/handle-webhook
if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python set_webhook.py WEBHOOK_URL")
    webhook_url = sys.argv[1]

    client = get_plaid_client()
    plaid_item_map = json.loads(secret_value_puller("plaid-item-map"))
    for item_id, secret_name in plaid_item_map.items():
        response = client.item.update_webhook(
            access_token=secret_value_puller(secret_name),
            webhook=webhook_url,
        )
        print(f"{item_id} -> {response.item.webhook}")
