from pymongo import MongoClient
from datetime import datetime

client = MongoClient("mongodb://127.0.0.1:27017/")
db = client["cracknest"]

user = {
    "name": "Student Demo",
    "email": f"student_{int(datetime.now().timestamp())}@college.edu",
    "password": "hashed_sample_password",
    "streak": 1,
    "createdAt": datetime.now()
}
res = db.users.insert_one(user)
uid = res.inserted_id

doc = db.users.find_one({"_id": uid})
db.users.update_one({"_id": uid}, {"$set": {"streak": 3}})
db.users.delete_one({"_id": uid})
