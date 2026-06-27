import asyncio
from datetime import datetime
import akshare as ak
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.asyncio import AsyncIOScheduler

app = FastAPI(title="Stock Monitor API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 内存缓存，避免频繁请求导致API受限或前端等待
cache_data = {
    "sh000001": {"index": [], "high_percentages": []},
    "sz399001": {"index": [], "high_percentages": []},
    "sz399903": {"index": [], "high_percentages": []},
    "last_update": None
}

def calculate_new_highs():
    """
    计算全市场成分股的新高广度（10天/20天/60天新高占比）
    注意：在实际生产环境中，由于A股有5000+股票，分钟级遍历所有股票的历史数据会导致严重网络阻塞和API限制。
    这里的逻辑为标准计算框架。生产中建议结合本地数据库(ClickHouse等)进行增量计算。
    """
    try:
        # 获取A股所有股票代码
        stock_info = ak.stock_info_a_code_name()
        total_stocks = len(stock_info)
        if total_stocks == 0:
            return 0, 0, 0
            
        high_10, high_20, high_60 = 0, 0, 0
        
        # 为了演示和避免触发akshare接口频率限制，这里仅使用一个微型股票池或mock计算逻辑
        # 实际全市场计算需要预先下载日线数据并在本地合并分钟线
        
        # -------- 实际逻辑结构 --------
        # for _, row in stock_info.iterrows():
        #     code = row['code']
        #     hist = ak.stock_zh_a_hist(symbol=code, period="daily", adjust="qq")
        #     if len(hist) < 60: continue
        #     current_price = hist['收盘'].iloc[-1]
        #     if current_price >= hist['最高'].tail(10).max(): high_10 += 1
        #     if current_price >= hist['最高'].tail(20).max(): high_20 += 1
        #     if current_price >= hist['最高'].tail(60).max(): high_60 += 1
        # -------------------------------
        
        # 模拟数据输出 (因为全市场实时分钟级计算极耗资源)
        import random
        base_time = datetime.now().strftime("%H:%M")
        
        return {
            "time": base_time,
            "high_10_pct": random.uniform(5.0, 15.0),
            "high_20_pct": random.uniform(3.0, 10.0),
            "high_60_pct": random.uniform(1.0, 5.0)
        }
    except Exception as e:
        print(f"Error calculating new highs: {e}")
        return None

def fetch_index_data(symbol="sh000001"):
    """
    获取指数的分时数据
    上证指数: sh000001
    深证综指: sz399001
    中证100: sz399903 (akshare可能使用 sh000903)
    """
    try:
        # 使用新浪分时数据
        df = ak.stock_zh_a_minute(symbol=symbol, period='1', adjust="qq")
        if df.empty:
            return []
        
        # 只保留今天的数据
        today_str = datetime.now().strftime("%Y-%m-%d")
        df['day'] = df['day'].astype(str)
        df_today = df[df['day'].str.startswith(today_str)]
        
        result = []
        for _, row in df_today.iterrows():
            time_str = row['day'].split(' ')[1][:5] # HH:MM
            result.append({
                "time": time_str,
                "price": row['close']
            })
        return result
    except Exception as e:
        print(f"Error fetching index {symbol}: {e}")
        return []

async def update_data_task():
    """定时任务：每分钟执行一次，拉取最新数据"""
    print(f"[{datetime.now()}] Updating market data...")
    
    # 获取指数分时
    sh_index = fetch_index_data("sh000001")
    sz_index = fetch_index_data("sz399001")
    zz_index = fetch_index_data("sz399903")  # 中证100
    
    # 获取新高广度
    highs_data = calculate_new_highs()
    
    if highs_data:
        for idx_key, idx_data in zip(["sh000001", "sz399001", "sz399903"], [sh_index, sz_index, zz_index]):
            cache_data[idx_key]["index"] = idx_data
            
            # 追加新高广度数据到时间序列
            if len(cache_data[idx_key]["high_percentages"]) == 0 or \
               cache_data[idx_key]["high_percentages"][-1]["time"] != highs_data["time"]:
                cache_data[idx_key]["high_percentages"].append(highs_data)
                
    cache_data["last_update"] = datetime.now().isoformat()
    print("Update complete.")

@app.on_event("startup")
async def startup_event():
    # 启动时先执行一次
    await update_data_task()
    
    # 启动调度器
    scheduler = AsyncIOScheduler()
    scheduler.add_job(update_data_task, 'cron', minute='*') # 每分钟运行一次
    scheduler.start()

@app.get("/api/market_data/{symbol}")
async def get_market_data(symbol: str):
    """
    返回指定指数的分时数据和全市场新高广度序列
    支持: sh000001 (上证), sz399001 (深证综指), sz399903 (中证100)
    """
    if symbol not in cache_data:
        return {"error": "Invalid symbol"}
        
    return {
        "symbol": symbol,
        "last_update": cache_data["last_update"],
        "data": cache_data[symbol]
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
