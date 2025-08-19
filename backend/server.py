from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
import hashlib
import jwt
import httpx
import asyncio
from bson import ObjectId

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'cryptop2p')]

# JWT Configuration
JWT_SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'crypto-p2p-secret-key-2024-super-secure')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# Create the main app
app = FastAPI(title="CryptoP2P API", version="1.0.0")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# CoinGecko Configuration
COINGECKO_BASE_URL = "https://api.coingecko.com/api/v3"
SUPPORTED_CRYPTOS = [
    'bitcoin', 'ethereum', 'tether', 'binancecoin', 'ripple',
    'cardano', 'dogecoin', 'solana', 'matic-network', 'litecoin'
]

# Models
class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: EmailStr
    password: str = Field(..., min_length=6)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(BaseModel):
    id: str
    username: str
    email: str
    rating: float = 5.0
    total_trades: int = 0
    created_at: datetime = Field(default_factory=datetime.utcnow)

class OfferCreate(BaseModel):
    crypto_symbol: str
    amount: float = Field(..., gt=0)
    price_per_unit: float = Field(..., gt=0)
    offer_type: str = Field(..., pattern="^(buy|sell)$")
    payment_methods: List[str] = []
    description: Optional[str] = None

class Offer(BaseModel):
    id: str
    user_id: str
    username: str
    crypto_symbol: str
    amount: float
    price_per_unit: float
    offer_type: str
    payment_methods: List[str]
    description: Optional[str] = None
    status: str = "active"
    user_rating: float = 5.0
    created_at: datetime = Field(default_factory=datetime.utcnow)

class TransactionCreate(BaseModel):
    offer_id: str
    amount: float = Field(..., gt=0)

class Transaction(BaseModel):
    id: str
    offer_id: str
    buyer_id: str
    seller_id: str
    crypto_symbol: str
    amount: float
    total_value: float
    status: str = "pending"
    created_at: datetime = Field(default_factory=datetime.utcnow)

# Helper Functions
def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(password: str, hashed: str) -> bool:
    return hash_password(password) == hashed

def create_jwt_token(user_data: dict) -> str:
    payload = {
        "user_id": user_data["id"],
        "username": user_data["username"],
        "email": user_data["email"],
        "exp": datetime.utcnow() + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"id": user_id})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

# Crypto Prices Service
class CryptoPriceService:
    def __init__(self):
        self.cache = {}
        self.last_update = None
        self.cache_duration = 60  # seconds
    
    async def get_crypto_prices(self) -> Dict[str, Any]:
        now = datetime.utcnow()
        
        # Check cache
        if (self.last_update and 
            (now - self.last_update).seconds < self.cache_duration and 
            self.cache):
            return self.cache
        
        try:
            async with httpx.AsyncClient() as client:
                # Get prices in USD and BRL
                crypto_ids = ",".join(SUPPORTED_CRYPTOS)
                url = f"{COINGECKO_BASE_URL}/simple/price"
                params = {
                    "ids": crypto_ids,
                    "vs_currencies": "usd,brl",
                    "include_24hr_change": "true"
                }
                
                response = await client.get(url, params=params)
                response.raise_for_status()
                
                data = response.json()
                
                # Format the data
                formatted_data = {}
                for crypto in SUPPORTED_CRYPTOS:
                    if crypto in data:
                        formatted_data[crypto] = {
                            "usd": data[crypto].get("usd", 0),
                            "brl": data[crypto].get("brl", 0),
                            "usd_24h_change": data[crypto].get("usd_24h_change", 0)
                        }
                
                self.cache = formatted_data
                self.last_update = now
                
                return formatted_data
                
        except Exception as e:
            logging.error(f"Error fetching crypto prices: {e}")
            # Return cached data or fallback
            if self.cache:
                return self.cache
            
            # Realistic fallback prices if API fails
            fallback_prices = {
                'bitcoin': {"usd": 61500, "brl": 310000, "usd_24h_change": 2.1},
                'ethereum': {"usd": 2650, "brl": 13300, "usd_24h_change": -1.5},
                'tether': {"usd": 1.00, "brl": 5.02, "usd_24h_change": 0.01},
                'binancecoin': {"usd": 585, "brl": 2950, "usd_24h_change": 3.7},
                'ripple': {"usd": 0.52, "brl": 2.62, "usd_24h_change": -0.8},
                'cardano': {"usd": 0.34, "brl": 1.71, "usd_24h_change": 1.2},
                'dogecoin': {"usd": 0.105, "brl": 0.53, "usd_24h_change": 4.2},
                'solana': {"usd": 145, "brl": 730, "usd_24h_change": -2.1},
                'matic-network': {"usd": 0.42, "brl": 2.12, "usd_24h_change": 1.8},
                'litecoin': {"usd": 71, "brl": 358, "usd_24h_change": -0.9}
            }
            return fallback_prices

crypto_service = CryptoPriceService()

# Authentication Routes
@api_router.post("/auth/register")
async def register_user(user_data: UserCreate):
    # Check if user already exists
    existing_user = await db.users.find_one({
        "$or": [
            {"email": user_data.email},
            {"username": user_data.username}
        ]
    })
    
    if existing_user:
        raise HTTPException(
            status_code=400, 
            detail="User with this email or username already exists"
        )
    
    # Create new user
    user_id = str(uuid.uuid4())
    user_dict = {
        "id": user_id,
        "username": user_data.username,
        "email": user_data.email,
        "password": hash_password(user_data.password),
        "rating": 5.0,
        "total_trades": 0,
        "created_at": datetime.utcnow()
    }
    
    await db.users.insert_one(user_dict)
    
    # Create JWT token
    token = create_jwt_token(user_dict)
    
    # Return user data without password
    user_response = User(**{k: v for k, v in user_dict.items() if k != "password"})
    
    return {
        "user": user_response,
        "token": token
    }

@api_router.post("/auth/login")
async def login_user(login_data: UserLogin):
    user = await db.users.find_one({"email": login_data.email})
    
    if not user or not verify_password(login_data.password, user["password"]):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )
    
    # Create JWT token
    token = create_jwt_token(user)
    
    # Return user data without password
    user_response = User(**{k: v for k, v in user.items() if k != "password"})
    
    return {
        "user": user_response,
        "token": token
    }

# Crypto Prices Route
@api_router.get("/crypto-prices")
async def get_crypto_prices():
    return await crypto_service.get_crypto_prices()

# Offers Routes
@api_router.post("/offers", response_model=Offer)
async def create_offer(offer_data: OfferCreate, current_user: dict = Depends(get_current_user)):
    # Validate crypto symbol
    if offer_data.crypto_symbol not in SUPPORTED_CRYPTOS:
        raise HTTPException(status_code=400, detail="Unsupported cryptocurrency")
    
    offer_id = str(uuid.uuid4())
    offer_dict = {
        "id": offer_id,
        "user_id": current_user["id"],
        "username": current_user["username"],
        "crypto_symbol": offer_data.crypto_symbol,
        "amount": offer_data.amount,
        "price_per_unit": offer_data.price_per_unit,
        "offer_type": offer_data.offer_type,
        "payment_methods": offer_data.payment_methods,
        "description": offer_data.description,
        "status": "active",
        "user_rating": current_user.get("rating", 5.0),
        "created_at": datetime.utcnow()
    }
    
    await db.offers.insert_one(offer_dict)
    
    return Offer(**offer_dict)

@api_router.get("/offers", response_model=List[Offer])
async def get_offers(
    crypto_symbol: Optional[str] = None,
    offer_type: Optional[str] = None,
    limit: int = 50
):
    query = {"status": "active"}
    
    if crypto_symbol:
        query["crypto_symbol"] = crypto_symbol
    if offer_type:
        query["offer_type"] = offer_type
    
    offers = await db.offers.find(query).limit(limit).sort("created_at", -1).to_list(length=None)
    
    return [Offer(**offer) for offer in offers]

@api_router.get("/my-offers", response_model=List[Offer])
async def get_my_offers(current_user: dict = Depends(get_current_user)):
    offers = await db.offers.find({"user_id": current_user["id"]}).sort("created_at", -1).to_list(length=None)
    return [Offer(**offer) for offer in offers]

@api_router.put("/offers/{offer_id}/status")
async def update_offer_status(
    offer_id: str,
    status: str,
    current_user: dict = Depends(get_current_user)
):
    if status not in ["active", "inactive", "completed"]:
        raise HTTPException(status_code=400, detail="Invalid status")
    
    result = await db.offers.update_one(
        {"id": offer_id, "user_id": current_user["id"]},
        {"$set": {"status": status}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Offer not found")
    
    return {"message": "Offer status updated successfully"}

# Transactions Routes
@api_router.post("/transactions", response_model=Transaction)
async def create_transaction(
    transaction_data: TransactionCreate,
    current_user: dict = Depends(get_current_user)
):
    # Get the offer
    offer = await db.offers.find_one({"id": transaction_data.offer_id, "status": "active"})
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found or not active")
    
    if offer["user_id"] == current_user["id"]:
        raise HTTPException(status_code=400, detail="Cannot trade with yourself")
    
    if transaction_data.amount > offer["amount"]:
        raise HTTPException(status_code=400, detail="Amount exceeds offer availability")
    
    # Create transaction
    transaction_id = str(uuid.uuid4())
    
    # Determine buyer and seller based on offer type
    if offer["offer_type"] == "sell":
        buyer_id = current_user["id"]
        seller_id = offer["user_id"]
    else:  # buy
        buyer_id = offer["user_id"]
        seller_id = current_user["id"]
    
    transaction_dict = {
        "id": transaction_id,
        "offer_id": transaction_data.offer_id,
        "buyer_id": buyer_id,
        "seller_id": seller_id,
        "crypto_symbol": offer["crypto_symbol"],
        "amount": transaction_data.amount,
        "total_value": transaction_data.amount * offer["price_per_unit"],
        "status": "pending",
        "created_at": datetime.utcnow()
    }
    
    await db.transactions.insert_one(transaction_dict)
    
    # Update offer amount
    new_amount = offer["amount"] - transaction_data.amount
    if new_amount <= 0:
        await db.offers.update_one(
            {"id": transaction_data.offer_id},
            {"$set": {"amount": 0, "status": "completed"}}
        )
    else:
        await db.offers.update_one(
            {"id": transaction_data.offer_id},
            {"$set": {"amount": new_amount}}
        )
    
    return Transaction(**transaction_dict)

@api_router.get("/my-transactions", response_model=List[Transaction])
async def get_my_transactions(current_user: dict = Depends(get_current_user)):
    transactions = await db.transactions.find({
        "$or": [
            {"buyer_id": current_user["id"]},
            {"seller_id": current_user["id"]}
        ]
    }).sort("created_at", -1).to_list(length=None)
    
    return [Transaction(**transaction) for transaction in transactions]

@api_router.put("/transactions/{transaction_id}/status")
async def update_transaction_status(
    transaction_id: str,
    status: str,
    current_user: dict = Depends(get_current_user)
):
    if status not in ["pending", "confirmed", "completed", "cancelled", "disputed"]:
        raise HTTPException(status_code=400, detail="Invalid status")
    
    # Get transaction
    transaction = await db.transactions.find_one({"id": transaction_id})
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    # Check if user is part of this transaction
    if current_user["id"] not in [transaction["buyer_id"], transaction["seller_id"]]:
        raise HTTPException(status_code=403, detail="Not authorized to update this transaction")
    
    result = await db.transactions.update_one(
        {"id": transaction_id},
        {"$set": {"status": status}}
    )
    
    # If transaction is completed, update user ratings and trade counts
    if status == "completed":
        await db.users.update_one(
            {"id": transaction["buyer_id"]},
            {"$inc": {"total_trades": 1}}
        )
        await db.users.update_one(
            {"id": transaction["seller_id"]},
            {"$inc": {"total_trades": 1}}
        )
    
    return {"message": "Transaction status updated successfully"}

# User Profile Routes
@api_router.get("/profile", response_model=User)
async def get_profile(current_user: dict = Depends(get_current_user)):
    return User(**{k: v for k, v in current_user.items() if k != "password"})

@api_router.get("/users/{user_id}", response_model=User)
async def get_user_profile(user_id: str):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return User(**{k: v for k, v in user.items() if k != "password"})

# Stats and Dashboard Routes
@api_router.get("/stats")
async def get_platform_stats():
    total_users = await db.users.count_documents({})
    total_offers = await db.offers.count_documents({"status": "active"})
    total_transactions = await db.transactions.count_documents({})
    
    # Get transaction volume by crypto
    pipeline = [
        {"$group": {
            "_id": "$crypto_symbol",
            "total_volume": {"$sum": "$total_value"},
            "transaction_count": {"$sum": 1}
        }}
    ]
    
    volume_stats = await db.transactions.aggregate(pipeline).to_list(length=None)
    
    return {
        "total_users": total_users,
        "active_offers": total_offers,
        "total_transactions": total_transactions,
        "volume_by_crypto": volume_stats
    }

# Health check
@api_router.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow(),
        "version": "1.0.0"
    }

# Legacy routes for compatibility
@api_router.get("/")
async def root():
    return {"message": "CryptoP2P API is running!"}

# Include the router in the main app
app.include_router(api_router)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

# Initialize database indexes
@app.on_event("startup")
async def create_indexes():
    # Create indexes for better performance
    await db.users.create_index("email", unique=True)
    await db.users.create_index("username", unique=True)
    await db.offers.create_index([("crypto_symbol", 1), ("offer_type", 1), ("status", 1)])
    await db.transactions.create_index([("buyer_id", 1), ("seller_id", 1)])
    logger.info("Database indexes created successfully")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)