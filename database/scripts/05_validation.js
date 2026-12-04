db = db.getSiblingDB("cracknest");

db.runCommand({
  collMod: "users",
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name", "email"],
      properties: {
        name: { bsonType: "string" },
        email: { bsonType: "string", pattern: "^.+@.+$" },
        streak: { bsonType: ["int", "double"], minimum: 0 }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});

var valid = db.users.insertOne({
  name: "Valid User",
  email: "valid" + Date.now() + "@college.edu",
  streak: 2
});

try {
  db.users.insertOne({ name: "Invalid User", email: "not-an-email" });
} catch (e) {}

db.users.deleteOne({ _id: valid.insertedId });
