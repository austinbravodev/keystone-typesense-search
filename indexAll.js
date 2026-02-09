import {
  ApolloClient,
  createHttpLink,
  gql,
  InMemoryCache,
} from "@apollo/client/core/index.js";
import { setContext } from "@apollo/client/link/context/index.js";

import Typesense from "typesense";

const LISTS = {
  Post: gql`
    query Posts(
      $where: PostWhereInput!
      $take: Int
      $skip: Int!
      $cursor: PostWhereUniqueInput
    ) {
      posts(where: $where, take: $take, skip: $skip, cursor: $cursor) {
        id
        title
        url
        redirectURL
        subtitle
        slug
        status
        publishedAt
        language
        sharingImage {
          id
          extension
        }
        type
        journalists {
          status
          title
          publishedAt
          avatar {
            extension
            id
          }
        }
        shows {
          status
          title
          publishedAt
        }
        regions {
          status
          publishedAt
          title
        }
        topics {
          status
          title
          publishedAt
        }
        liveAt
        ended
        featured
        featuredImage {
          id
          extension
        }
        featuredImageURL
        caption
        featuredVideo
        videoAccess
        audio
        audioAccess
        contentAccess
      }
    }
  `,
  Region: gql`
    query Regions(
      $where: RegionWhereInput!
      $take: Int
      $skip: Int!
      $cursor: RegionWhereUniqueInput
    ) {
      regions(where: $where, take: $take, skip: $skip, cursor: $cursor) {
        id
        title
        subtitle
        abbreviation
        slug
        status
        publishedAt
        language
        sharingImage {
          id
          extension
        }
        image {
          id
          extension
        }
        mobileImage {
          id
          extension
        }
        links {
          id
          text
          url
        }
        logo {
          id
          extension
        }
        flag
      }
    }
  `,
  Show: gql`
    query Shows(
      $where: ShowWhereInput!
      $take: Int
      $skip: Int!
      $cursor: ShowWhereUniqueInput
    ) {
      shows(where: $where, take: $take, skip: $skip, cursor: $cursor) {
        id
        title
        subtitle
        slug
        status
        publishedAt
        language
        sharingImage {
          id
          extension
        }
        image {
          id
          extension
        }
        mobileImage {
          id
          extension
        }
        links {
          id
          text
          url
        }
      }
    }
  `,
  Journalist: gql`
    query Journalists(
      $where: JournalistWhereInput!
      $take: Int
      $skip: Int!
      $cursor: JournalistWhereUniqueInput
    ) {
      journalists(where: $where, take: $take, skip: $skip, cursor: $cursor) {
        id
        title
        subtitle
        slug
        status
        publishedAt
        language
        avatar {
          id
          extension
        }
        sharingImage {
          id
          extension
        }
        image {
          id
          extension
        }
        mobileImage {
          id
          extension
        }
        links {
          id
          text
          url
        }
      }
    }
  `,
  Topic: gql`
    query Topics(
      $where: TopicWhereInput!
      $take: Int
      $skip: Int!
      $cursor: TopicWhereUniqueInput
    ) {
      topics(where: $where, take: $take, skip: $skip, cursor: $cursor) {
        id
        title
        subtitle
        slug
        status
        publishedAt
        language
        sharingImage {
          id
          extension
        }
        image {
          id
          extension
        }
        mobileImage {
          id
          extension
        }
        links {
          id
          text
          url
        }
      }
    }
  `,
};

function createImgURL(item, name) {
  return `${process.env.IMAGES_URL}${item[name].id}.${item[name].extension}`;
}

const httpLink = createHttpLink({
  uri: process.env.API_URL,
});

const authLink = setContext((_, { headers }) => {
  return {
    headers: {
      ...headers,
      "keystone-authorization": process.env.KEYSTONE_API_KEY,
    },
  };
});

const client = new ApolloClient({
  link: authLink.concat(httpLink),
  cache: new InMemoryCache(),
  defaultOptions: {
    query: {
      fetchPolicy: "no-cache",
    },
  },
});

const typesenseClient = new Typesense.Client({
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
  connectionTimeoutSeconds: parseInt(process.env.TYPESENSE_TIMEOUT) || 5 * 60,
});

function createDocument({ listKey, item }) {
  const itemPublishedAt = new Date(item.publishedAt);
  const currentDate = new Date();

  if (item.status === "published" && currentDate >= itemPublishedAt) {
    const doc = { id: item.id, title: item.title, slug: item.slug };

    if (listKey !== "Post") {
      doc.type = listKey;
      if (item.subtitle) doc.subtitle = item.subtitle;
      if (listKey === "Region" && item.flag) doc.flag = item.flag;
    } else {
      doc.type = item.type;
      doc.publishedAt = itemPublishedAt.valueOf();

      for (const cat of ["regions", "shows", "journalists", "topics"]) {
        if (item[cat].length) {
          doc[cat] = item[cat]
            .filter(
              (c) =>
                c.status === "published" &&
                new Date(c.publishedAt) <= currentDate,
            )
            .map((c) =>
              cat === "journalists"
                ? {
                    title: c.title,
                    avatar:
                      c.avatar &&
                      `${process.env.IMAGES_URL}${c.avatar.id}.${c.avatar.extension}`,
                  }
                : c.title,
            );
        }
      }
    }

    if (item.avatar?.id) {
      doc.avatar = createImgURL(item, "avatar");
    } else if (item.mobileImage?.id) {
      doc.image = createImgURL(item, "mobileImage");
    } else if (item.image?.id) {
      doc.image = createImgURL(item, "image");
    } else if (item.featuredImage?.id) {
      doc.image = createImgURL(item, "featuredImage");
    } else if (item.featuredImageURL) {
      doc.image = item.featuredImageURL;
    } else if (item.sharingImage?.id) {
      doc.image = createImgURL(item, "sharingImage");
    }

    if (item.redirectURL) doc.redirect = true;

    return doc;
  }
}

function upsert(listKey, documents) {
  const index = listKey === "Post" ? "posts" : "categories";

  typesenseClient
    .collections(index)
    .documents()
    .import(documents, { action: "upsert" })
    .then((res) => {
      for (const docRes of res) {
        // could throw error if document is string (but likely won't run)
        if (!docRes.success)
          console.error(`${listKey} ${docRes.document.id}: ${docRes.error}`);
      }
    })
    .catch((e) => {
      for (const docRes of e.importResults || []) {
        if (!docRes.success)
          console.error(
            `${listKey} ${JSON.parse(docRes.document).id}: ${docRes.error}`,
          );
      }

      console.error(e);
    });
}

async function indexAll() {
  const take = 40;

  for (let listKey of process.env.LISTS.split(",")) {
    const allItems = [];
    let data;
    listKey = listKey.trim();

    do {
      const res = await client.query({
        query: LISTS[listKey],
        variables: {
          where: {
            status: {
              equals: "published",
            },
            publishedAt: {
              lte: new Date().toISOString(),
            },
            ...(process.env.UPDATED_AT_MINUTES_AGO
              ? {
                  updatedAt: {
                    gte: new Date(
                      Date.now() -
                        1000 *
                          60 *
                          parseInt(process.env.UPDATED_AT_MINUTES_AGO),
                    ).toISOString(),
                  },
                }
              : {}),
          },
          orderBy: [
            {
              updatedAt: "desc",
            },
          ],
          take: take,
          ...(data
            ? {
                skip: 1,
                cursor: {
                  id: data[data.length - 1].id,
                },
              }
            : {
                skip: 0,
              }),
        },
      });

      data = res.data[listKey.toLowerCase() + "s"];

      allItems.push(...data);
    } while (data.length === take);

    if (allItems.length) {
      upsert(
        listKey,
        allItems.map((item) => createDocument({ listKey, item })),
      );
    }
  }
}

await indexAll();
