import os
from databricks import sql
from dotenv import load_dotenv

# Load environment variables from .env
load_dotenv()

SERVER_HOSTNAME = os.getenv("DATABRICKS_SERVER_HOSTNAME")
HTTP_PATH = os.getenv("DATABRICKS_HTTP_PATH")
ACCESS_TOKEN = os.getenv("DATABRICKS_TOKEN")

def test_databricks_connection():
    print("Testing connection to Databricks SQL Warehouse...")
    print(f"Host: {SERVER_HOSTNAME}")
    print(f"HTTP Path: {HTTP_PATH}")
    
    if not all([SERVER_HOSTNAME, HTTP_PATH, ACCESS_TOKEN]):
        print("❌ Error: Missing credentials in .env file.")
        return

    try:
        # Establish connection
        connection = sql.connect(
            server_hostname=SERVER_HOSTNAME,
            http_path=HTTP_PATH,
            access_token=ACCESS_TOKEN
        )
        
        cursor = connection.cursor()
        
        # 1. Basic sanity test query
        cursor.execute("SELECT 1 AS status")
        result = cursor.fetchall()
        print("✅ Base Connection Successful! (Result: 1)")

        # 2. Test access to the Gold layer table
        print("\nQuerying 'pharma_sales.gold.gold_rep_month_summary'...")
        cursor.execute("SELECT * FROM pharma_sales.gold.gold_rep_month_summary LIMIT 2")
        gold_rows = cursor.fetchall()
        print(f"✅ Successfully read Gold Summary table! ({len(gold_rows)} rows retrieved)")

        # 3. Test access to the ML layer table
        print("\nQuerying 'pharma_sales.ml.causal_effects'...")
        cursor.execute("SELECT * FROM pharma_sales.ml.causal_effects LIMIT 2")
        ml_rows = cursor.fetchall()
        print(f"✅ Successfully read ML Causal Effects table! ({len(ml_rows)} rows retrieved)")

        cursor.close()
        connection.close()
        print("\n🎉 Everything is set up and working for your FastAPI backend!")

    except Exception as e:
        print("\n❌ Connection Failed!")
        print(f"Details: {e}")

if __name__ == "__main__":
    test_databricks_connection()