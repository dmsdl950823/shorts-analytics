import "dotenv/config";
import { Client } from "@notionhq/client";

const notion = new Client({
  auth: process.env.NOTION_API_KEY,
});

const databaseId = process.env.NOTION_SHORTS_DATABASE_ID;

if (!databaseId) {
  throw new Error("NOTION_SHORTS_DATABASE_ID is missing");
}

const db = (await notion.databases.retrieve({
  database_id: databaseId,
})) as { data_sources?: Array<{ id: string }> };

const dataSourceId = db.data_sources?.[0]?.id;
if (!dataSourceId) {
  throw new Error("No data source found for database");
}

const dataSource = await notion.dataSources.retrieve({
  data_source_id: dataSourceId,
});

console.log(JSON.stringify(dataSource, null, 2));
