import fetch from "node-fetch";
import Typesense from "typesense";

const client = new Typesense.Client({
  ...(process.env.NODE_ENV === "development"
    ? {
        nodes: [
          {
            host: process.env.TYPESENSE_CLUSTER,
            port: process.env.TYPESENSE_PORT,
            protocol: process.env.TYPESENSE_PROTOCOL,
          },
        ],
      }
    : {
        nearestNode: {
          host: process.env.TYPESENSE_CLUSTER + ".a1.typesense.net",
          port: process.env.TYPESENSE_PORT,
          protocol: process.env.TYPESENSE_PROTOCOL,
        },
        nodes: [
          {
            host: process.env.TYPESENSE_CLUSTER + "-1.a1.typesense.net",
            port: process.env.TYPESENSE_PORT,
            protocol: process.env.TYPESENSE_PROTOCOL,
          },
          {
            host: process.env.TYPESENSE_CLUSTER + "-2.a1.typesense.net",
            port: process.env.TYPESENSE_PORT,
            protocol: process.env.TYPESENSE_PROTOCOL,
          },
          {
            host: process.env.TYPESENSE_CLUSTER + "-3.a1.typesense.net",
            port: process.env.TYPESENSE_PORT,
            protocol: process.env.TYPESENSE_PROTOCOL,
          },
        ],
      }),
  apiKey: process.env.TYPESENSE_ADMIN_API_KEY,
  connectionTimeoutSeconds: 2,
});

const schemas = [
  {
    name: "posts",
    enable_nested_fields: true,
    fields: [
      {
        name: "title",
        type: "string",
      },
      {
        name: "type",
        type: "string",
      },
      { name: "shows", type: "string[]", optional: true },
      { name: "topics", type: "string[]", optional: true },
      { name: "journalists.title", type: "string[]", optional: true },
      { name: "regions", type: "string[]", optional: true },
      {
        name: "publishedAt",
        type: "int64",
      },
      // {
      //   name: "slug",
      //   type: "string",
      //   optional: true,
      //   index: false,
      // },
      // {
      //   name: "image",
      //   type: "string",
      //   optional: true,
      //   index: false,
      // },
    ],
    default_sorting_field: "publishedAt",
  },
  {
    name: "categories",
    fields: [
      {
        name: "title",
        type: "string",
      },
      {
        name: "subtitle",
        type: "string",
        optional: true,
      },
      {
        name: "type",
        type: "string",
      },
      // {
      //   name: "slug",
      //   type: "string",
      //   optional: true,
      //   index: false,
      // },
      // {
      //   name: "flag",
      //   type: "string",
      //   optional: true,
      //   index: false,
      // },
      // {
      //   name: "avatar",
      //   type: "string",
      //   optional: true,
      //   index: false,
      // },
      // {
      //   name: "image",
      //   type: "string",
      //   optional: true,
      //   index: false,
      // },
    ],
  },
];

const drop = async () => {
  for (const schema of schemas) {
    console.log(`Deleting ${schema.name} if exists`);
    try {
      await client.collections(schema.name).delete();
    } catch (e) {
      if (e.httpStatus !== 404) throw e;
    }
  }
};

const create = async () => {
  for (const schema of schemas) {
    const resp = await client.collections().create(schema);
    console.log("Created " + schema.name);
    console.log(resp);
  }
};

console.log("Initializing Typesense...");

const makeKey = async () => {
  const resp = await fetch(
    `${process.env.TYPESENSE_PROTOCOL}://${process.env.TYPESENSE_CLUSTER}:${process.env.TYPESENSE_PORT}/keys`,
    {
      method: "post",
      body: JSON.stringify({
        description: "Search-only key",
        actions: ["documents:search"],
        collections: ["*"],
      }),
      headers: {
        "Content-Type": "application/json",
        "X-TYPESENSE-API-KEY": process.env.TYPESENSE_ADMIN_API_KEY,
      },
    },
  );

  console.log("\nTypesense Search-only API key: " + (await resp.json()).value);
};

(async () => {
  await drop();
  await create();
  if (process.env.NODE_ENV === "development") await makeKey();
})();
