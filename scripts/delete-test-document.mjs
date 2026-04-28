import mysql from "mysql2/promise";

const markers = ["%tmp-franchise-demo%", "%upload -> list -> open%", "%тестов%"];

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not configured");
  process.exit(1);
}

const connection = await mysql.createConnection(process.env.DATABASE_URL);

try {
  const [rows] = await connection.execute(
    `SELECT id, folderKey, title, fileName, description
     FROM franchiseDocuments
     WHERE LOWER(fileName) LIKE ?
        OR LOWER(title) LIKE ?
        OR LOWER(COALESCE(description, '')) LIKE ?`,
    markers,
  );

  console.log(JSON.stringify({ matchesBeforeDelete: rows }, null, 2));

  const [result] = await connection.execute(
    `DELETE FROM franchiseDocuments
     WHERE LOWER(fileName) LIKE ?
        OR LOWER(title) LIKE ?
        OR LOWER(COALESCE(description, '')) LIKE ?`,
    markers,
  );

  console.log(JSON.stringify({ deletedRows: result.affectedRows ?? 0 }, null, 2));
} finally {
  await connection.end();
}
