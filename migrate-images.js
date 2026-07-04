require("dotenv").config();

const mysql = require("mysql2/promise");
const axios = require("axios");
const fs = require("fs");
const path = require("path");
const FormData = require("form-data");

const UPLOADS_DIR = process.env.UPLOADS_DIR

const strapi = axios.create({
  baseURL: process.env.STRAPI_URL,
  headers: {
    Authorization: `Bearer ${process.env.STRAPI_TOKEN}`,
  },
});

async function uploadFile(filePath) {
  const form = new FormData();

  form.append(
    "files",
    fs.createReadStream(filePath)
  );

  const response = await axios.post(
    `${process.env.STRAPI_URL}/api/upload`,
    form,
    {
      headers: {
        ...form.getHeaders(),
        Authorization: `Bearer ${process.env.STRAPI_TOKEN}`,
      },
      maxBodyLength: Infinity,
    }
  );

  return response.data[0];
}

function getRelativeUploadPath(guid) {
  if (!guid) return null;

  const marker = "/uploads/";
  const idx = guid.indexOf(marker);

  if (idx === -1) {
    return null;
  }

  return guid.substring(
    idx + marker.length
  );
}

async function run() {
  const db = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  try {
    const [posts] = await db.query(`
      SELECT
        p.ID,
        p.post_name,
        pm.meta_value AS thumbnail_id
      FROM wp_posts p
      JOIN wp_postmeta pm
        ON p.ID = pm.post_id
      WHERE pm.meta_key = '_thumbnail_id'
        AND p.post_type = 'post'
        AND p.post_status = 'publish'
    `);

    console.log(
      `Found ${posts.length} posts with featured images`
    );

    for (const post of posts) {
      try {
        console.log(
          `\nProcessing: ${post.post_name}`
        );

        const [attachmentRows] =
          await db.query(
            `
            SELECT guid
            FROM wp_posts
            WHERE ID = ?
          `,
            [post.thumbnail_id]
          );

        if (!attachmentRows.length) {
          console.log(
            `No attachment found for thumbnail ID ${post.thumbnail_id}`
          );
          continue;
        }

        const guid =
          attachmentRows[0]?.guid;

        if (!guid) {
          console.log(
            `Attachment ${post.thumbnail_id} has no guid`
          );
          continue;
        }

        const relativePath =
          getRelativeUploadPath(guid);

        if (!relativePath) {
          console.log(
            `Could not extract path from guid: ${guid}`
          );
          continue;
        }

        const filePath = path.join(
          UPLOADS_DIR,
          relativePath.replace(
            /\//g,
            path.sep
          )
        );

        if (
          !fs.existsSync(filePath)
        ) {
          console.log(
            `File not found: ${filePath}`
          );
          continue;
        }

        console.log(
          "Uploading image..."
        );

        const uploaded =
          await uploadFile(filePath);

        console.log(
          `Uploaded image ID: ${uploaded.id}`
        );

        const articleRes =
          await strapi.get(
            `/api/articles?filters[slug][$eq]=${encodeURIComponent(
              post.post_name
            )}`
          );

        const article =
          articleRes.data.data?.[0];

        if (!article) {
          console.log(
            `Strapi article not found: ${post.post_name}`
          );
          continue;
        }

        console.log(
          `Updating article ${article.documentId}`
        );

        await strapi.put(
          `/api/articles/${article.documentId}`,
          {
            data: {
              featuredImage:
                uploaded.id,
            },
          }
        );

        console.log(
          `✓ Featured image attached to ${post.post_name}`
        );
      } catch (err) {
        console.log(
          `✗ Failed for ${post.post_name}`
        );

        if (
          err.response?.data
        ) {
          console.dir(
            err.response.data,
            { depth: null }
          );
        } else {
          console.error(
            err.message || err
          );
        }
      }
    }
  } finally {
    await db.end();
  }

  console.log(
    "\n🎉 Featured image migration complete"
  );
}

run().catch(console.error);