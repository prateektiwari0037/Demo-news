# Local MongoDB Setup (Replica Set, Backup & Restore)

## 1. Enabling Single-Node Replica Set (`rs0`)

ShabdBan uses MongoDB multi-document transactions when publishing articles, approving reporter applications, and recording editorial decisions.

On Windows with MongoDB 8.2 installed at `C:\Program Files\MongoDB\Server\8.2`:

1. Edit `C:\Program Files\MongoDB\Server\8.2\bin\mongod.cfg` (as Administrator) and add:
   ```yaml
   replication:
     replSetName: rs0
   ```
2. Restart the MongoDB Windows service (`MongoDB`).
3. Initialize the replica set once using `mongosh`:
   ```javascript
   rs.initiate()
   ```
4. Use this connection string in `server/.env`:
   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/shabdban?replicaSet=rs0
   ```

> **Note:** On a standalone MongoDB instance without `rs0`, `server/src/config/db.js` automatically detects the topology and falls back gracefully so local development still works, though multi-document ACID transactions require `rs0`.

## 2. Backup & Restore

```powershell
# Backup local database
mongodump --uri="mongodb://127.0.0.1:27017/shabdban?replicaSet=rs0" --out="./backups/shabdban-backup"

# Restore local database
mongorestore --uri="mongodb://127.0.0.1:27017/shabdban?replicaSet=rs0" "./backups/shabdban-backup/shabdban"
```

Never run destructive seed or test scripts against your production database.
