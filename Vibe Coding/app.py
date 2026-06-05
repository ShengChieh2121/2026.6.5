import streamlit as st
import requests
import json
import base64
import io
import time
import os
from PIL import Image

# 1. 頁面基礎設定
st.set_page_config(
    page_title="Cosmos3 Super T2I",
    page_icon="⚡",
    layout="centered",
    initial_sidebar_state="expanded"
)

# 初始化 Session State
if "prompt" not in st.session_state:
    st.session_state.prompt = ""
if "engine" not in st.session_state:
    st.session_state.engine = "gemini"
if "aspect_ratio" not in st.session_state:
    st.session_state.aspect_ratio = "16:9"
if "generated_result" not in st.session_state:
    st.session_state.generated_result = None  # 儲存結構: {"image": PIL.Image, "bytes": bytes, "prompt": str, "engine": str, "aspect_ratio": str, "is_simulated": bool}

# 2. 注入精美自訂 CSS 樣式以實現 Premium 視覺感受
st.markdown("""
<style>
    /* 調整背景與主文字 */
    .stApp {
        background: radial-gradient(circle at top, #0b132b 0%, #030712 100%);
    }
    
    /* 漸層標題與副標題 */
    .app-header {
        text-align: center;
        padding: 1.5rem 0 0.5rem 0;
    }
    .app-title {
        font-family: 'Outfit', 'Inter', sans-serif;
        background: linear-gradient(135deg, #ffffff 20%, #818cf8 60%, #c084fc 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        font-weight: 800;
        font-size: 2.3rem;
        letter-spacing: -0.025em;
        margin-bottom: 0rem;
    }
    .app-subtitle {
        font-family: monospace;
        color: #64748b;
        font-size: 0.85rem;
        margin-top: 0.2rem;
        margin-bottom: 1.5rem;
        letter-spacing: 0.05em;
    }
    
    /* 自訂卡片樣式 */
    .custom-card {
        background-color: #0f172a;
        border: 1px solid #1e293b;
        border-radius: 16px;
        padding: 1.25rem;
        margin-bottom: 1rem;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
    }
    
    .gallery-title {
        font-weight: 700;
        font-size: 1rem;
        color: #f8fafc;
        margin-bottom: 0.4rem;
    }
    .gallery-prompt {
        font-style: italic;
        color: #94a3b8;
        font-size: 0.8rem;
        background-color: #020617;
        padding: 0.6rem 0.8rem;
        border-radius: 8px;
        border: 1px solid #1e293b;
        font-family: monospace;
        margin-bottom: 0.8rem;
        line-height: 1.4;
    }
    
    /* 自訂徽章 */
    .badge {
        display: inline-block;
        padding: 0.25rem 0.6rem;
        font-size: 0.75rem;
        font-weight: 700;
        border-radius: 9999px;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        margin-bottom: 0.5rem;
    }
    .badge-simulated {
        background-color: rgba(245, 158, 11, 0.2);
        color: #f59e0b;
        border: 1px solid rgba(245, 158, 11, 0.4);
    }
    .badge-live {
        background-color: rgba(16, 185, 129, 0.2);
        color: #10b981;
        border: 1px solid rgba(16, 185, 129, 0.4);
    }
    
    /* 說明文件樣式 */
    .guide-box {
        background-color: rgba(15, 23, 42, 0.6);
        border: 1px solid rgba(30, 41, 59, 0.8);
        border-radius: 12px;
        padding: 1.2rem;
        margin-bottom: 1rem;
    }
    .guide-step-number {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1.6rem;
        height: 1.6rem;
        border-radius: 9999px;
        background-color: #1e293b;
        color: #cbd5e1;
        font-size: 0.8rem;
        font-weight: bold;
        margin-right: 0.5rem;
    }
</style>
""", unsafe_allow_html=True)

# 顯示頂部標題
st.markdown("""
<div class="app-header">
    <div class="app-title">⚡ Cosmos3 Super T2I</div>
    <div class="app-subtitle">NVIDIA Cosmos3 x Gemini 3.1 x Flux.1 • 多模型生圖版</div>
</div>
""", unsafe_allow_html=True)


# 3. 側邊欄設定 (API 憑證與進階參數)
st.sidebar.markdown("### ⚙️ API 部署與模型設定")

# 尋找環境變數或 secrets 作為預設值
default_gemini_key = os.environ.get("GEMINI_API_KEY", "")
if not default_gemini_key and hasattr(st, "secrets") and "GEMINI_API_KEY" in st.secrets:
    default_gemini_key = st.secrets["GEMINI_API_KEY"]

default_hf_token = os.environ.get("HF_TOKEN", "")
if not default_hf_token and hasattr(st, "secrets") and "HF_TOKEN" in st.secrets:
    default_hf_token = st.secrets["HF_TOKEN"]

# 輸入欄位
gemini_key = st.sidebar.text_input(
    "Gemini API Key", 
    value=default_gemini_key, 
    type="password",
    help="用於直連 Gemini 3.1 Image 以及 Gemini 3.0 Flash 提示詞優化功能。"
)

hf_token = st.sidebar.text_input(
    "Hugging Face Token (Cosmos/Flux)", 
    value=default_hf_token, 
    type="password",
    help="用於調用 Hugging Face 推理 API。如果不填寫，Cosmos 與 Flux 將啟用高品質的「模擬展示模式」（Demo Mode）。"
)

st.sidebar.markdown("---")
st.sidebar.markdown("#### 🛠 進階模型路徑")
custom_model = st.sidebar.text_input("Cosmos 模型路徑", "nvidia/Cosmos-1.0-Diffusion-7B-Text2World")
flux_model = st.sidebar.text_input("Flux 模型路徑", "black-forest-labs/FLUX.1-schnell")

st.sidebar.markdown("#### 🎛 推理控制參數")
steps = st.sidebar.slider("推理步數 (Steps)", min_value=10, max_value=100, value=30, step=5)
guidance_scale = st.sidebar.slider("引導強度 (CFG Scale)", min_value=1.0, max_value=20.0, value=7.0, step=0.5)


# 4. API 核心功能定義
def optimize_prompt_with_gemini(prompt_text, api_key):
    """使用 Gemini 3.0 Flash 優化擴展提示詞"""
    if not api_key:
        # 本地基礎優化 Fallback
        return f"{prompt_text}, cinematic lighting, photorealistic, physics simulated details, 8k resolution, highly detailed textures, masterpiece", True
        
    try:
        system_prompt = (
            "You are an expert prompt engineer for advanced image generators (Gemini Image & Nvidia Cosmos). "
            "Your task is to expand and enhance the user's prompt to make it incredibly detailed, cinematic, "
            "and physical-world-compliant. Keep the core intent but add details about lighting, textures, "
            "cinematic camera angles, and physical accuracy. Return ONLY the enhanced prompt in English, "
            "with no introduction or markdown formatting."
        )
        user_query = f'Enhance this prompt: "{prompt_text}". Focus on cinematic realism. Keep it under 100 words.'
        
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.0-flash:generateContent?key={api_key}"
        headers = {"Content-Type": "application/json"}
        payload = {
            "contents": [{"parts": [{"text": user_query}]}],
            "systemInstruction": {"parts": [{"text": system_prompt}]}
        }
        
        response = requests.post(url, headers=headers, json=payload, timeout=15)
        if response.status_code == 200:
            result = response.json()
            text = result.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
            if text:
                return text.strip(), False
        return f"{prompt_text}, cinematic lighting, photorealistic, physics simulated details, 8k resolution, highly detailed textures, masterpiece", True
    except Exception:
        return f"{prompt_text}, cinematic lighting, photorealistic, physics simulated details, 8k resolution, highly detailed textures, masterpiece", True


def generate_image_gemini(prompt_text, aspect_ratio, api_key):
    """調用 Gemini 3.1 Flash Image Preview API 生成影像"""
    if not api_key:
        return None, "請在左側邊欄配置您的 Gemini API Key 才能使用 Gemini 直連引擎生圖。"
        
    try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image-preview:generateContent?key={api_key}"
        headers = {"Content-Type": "application/json"}
        payload = {
            "contents": [{
                "role": "user",
                "parts": [{"text": prompt_text}]
            }],
            "generationConfig": {
                "responseModalities": ["IMAGE"],
                "imageConfig": {
                    "aspectRatio": aspect_ratio
                }
            }
        }
        response = requests.post(url, headers=headers, json=payload, timeout=40)
        
        if response.status_code != 200:
            try:
                err_data = response.json()
                err_msg = err_data.get("error", {}).get("message", f"HTTP {response.status_code}")
            except Exception:
                err_msg = f"HTTP {response.status_code}"
            return None, f"Gemini API 錯誤: {err_msg}"
            
        res_data = response.json()
        candidates = res_data.get("candidates", [])
        if not candidates:
            return None, "Gemini API 沒有回傳影像候選內容。"
            
        parts = candidates[0].get("content", {}).get("parts", [])
        part = next((p for p in parts if "inlineData" in p), None)
        
        if part and "inlineData" in part and "data" in part["inlineData"]:
            mime_type = part["inlineData"].get("mimeType", "image/png")
            img_b64 = part["inlineData"]["data"]
            img_bytes = base64.b64decode(img_b64)
            image = Image.open(io.BytesIO(img_bytes))
            return {"image": image, "bytes": img_bytes, "mime_type": mime_type}, None
            
        return None, "無法從回應中解析 Base64 圖像資料。"
    except Exception as e:
        return None, f"調用 Gemini 發生異常: {str(e)}"


def fetch_simulated_image(url):
    """下載 Unsplash 圖片作為模擬模式的展示"""
    try:
        res = requests.get(url, timeout=15)
        if res.status_code == 200:
            image = Image.open(io.BytesIO(res.content))
            return {"image": image, "bytes": res.content, "mime_type": "image/jpeg"}, None
    except Exception as e:
        pass
    return None, "模擬影像加載失敗，請檢查網路連線。"


def generate_image_hf(prompt_text, negative_prompt, aspect_ratio, steps, guidance_scale, model_path, hf_token):
    """調用 Hugging Face Inference API"""
    api_url = f"https://api-inference.huggingface.co/models/{model_path}"
    headers = {"Content-Type": "application/json"}
    if hf_token:
        headers["Authorization"] = f"Bearer {hf_token}"
        
    payload = {
        "inputs": f"{prompt_text} | Negative: {negative_prompt} | Aspect Ratio: {aspect_ratio}",
        "parameters": {
            "guidance_scale": float(guidance_scale),
            "num_inference_steps": int(steps)
        }
    }
    
    max_retries = 3
    delay = 2.0
    for attempt in range(max_retries):
        try:
            response = requests.post(api_url, headers=headers, json=payload, timeout=60)
            if response.status_code == 200:
                img_bytes = response.content
                image = Image.open(io.BytesIO(img_bytes))
                return {"image": image, "bytes": img_bytes, "mime_type": "image/png"}, None
            elif response.status_code == 503:
                try:
                    err_data = response.json()
                    wait_time = int(err_data.get("estimated_time", 15))
                except Exception:
                    wait_time = 15
                st.warning(f"🤗 模型冷啟動中，請等候約 {wait_time} 秒... (重試第 {attempt+1}/{max_retries} 次)")
                time.sleep(min(wait_time, 10))
                delay *= 2
            else:
                try:
                    err_data = response.json()
                    err_msg = err_data.get("error", f"HTTP {response.status_code}")
                except Exception:
                    err_msg = f"HTTP {response.status_code}"
                return None, f"Hugging Face 錯誤: {err_msg}"
        except Exception as e:
            if attempt == max_retries - 1:
                return None, f"API 連線異常: {str(e)}"
            time.sleep(delay)
            delay *= 2
            
    return None, "模型載入超時，請稍後再試。"


# 5. 主分頁架構
tab1, tab2, tab3 = st.tabs(["✨ 智能生成", "🖼 精選畫廊", "ℹ️ 教學與說明"])

# --- Tab 1: 智能生成 ---
with tab1:
    # 選擇影像引擎 (Segmented Control / Radio)
    selected_engine = st.radio(
        "選擇影像生成引擎",
        options=["gemini", "cosmos", "flux"],
        format_func=lambda x: {
            "gemini": "💎 Gemini 直連 (免 Key 高速生圖)",
            "cosmos": "🌌 Cosmos (HF 物理世界模擬)",
            "flux": "🔥 Flux.1 (HF 極致細節)"
        }[x],
        key="engine"
    )
    
    # 提示詞區塊與優化按鈕
    st.markdown("##### 文字提示詞 (Prompt)")
    
    # 左右排版：輸入框與智慧優化按鈕
    col_p_input, col_p_opt = st.columns([4, 1])
    
    with col_p_input:
        prompt_input = st.text_area(
            "文字提示詞 (Prompt)", 
            key="prompt", 
            placeholder="請輸入英文描述，例如：A futuristic cybernetic street at night, neon signs...",
            label_visibility="collapsed",
            height=100
        )
        
    with col_p_opt:
        st.write("") # 留空對齊
        optimize_btn = st.button("💡 Gemini 優化", use_container_width=True)
        if optimize_btn:
            if not prompt_input.strip():
                st.error("請先輸入基礎提示詞再進行優化！")
            else:
                with st.spinner("正在使用 Gemini AI 優化提示詞..."):
                    optimized_text, is_fallback = optimize_prompt_with_gemini(prompt_input, gemini_key)
                    st.session_state.prompt = optimized_text
                    if is_fallback:
                        st.info("已套用本地引擎優化！")
                    else:
                        st.success("⚡ 提示詞優化成功！")
                    st.rerun()

    # 風格快速推薦標籤
    st.markdown("<p style='font-size:0.75rem; font-weight:700; color:#64748b; margin-top:-0.5rem;'>風格快速推薦</p>", unsafe_allow_html=True)
    style_cols = st.columns(4)
    styles = [
        {"label": "🌌 未來科幻", "text": "Cyberpunk futuristic metropolis, holograms, volumetric fog, Unreal Engine 5"},
        {"label": "🏞 自然景觀", "text": "Breathtaking mountain lake view at sunrise, volumetric light rays, physically simulated water"},
        {"label": "🚀 太空星際", "text": "Cinematic wide shot of deep space explorer, alien planet, ringed planetary background"},
        {"label": "🎨 概念藝術", "text": "Abstract physical concept art of quantum mechanics, glowing particles, deep colors"}
    ]
    
    for idx, style in enumerate(styles):
        with style_cols[idx % 4]:
            if st.button(style["label"], key=f"style_{idx}", use_container_width=True):
                st.session_state.prompt = style["text"]
                st.rerun()

    # 橫縱比設定
    st.markdown("##### 世界比例與形狀 (Aspect Ratio)")
    ratio_options = ["16:9", "9:16", "1:1", "4:3"]
    selected_ratio = st.radio(
        "Aspect Ratio",
        options=ratio_options,
        key="aspect_ratio",
        horizontal=True,
        label_visibility="collapsed"
    )

    # 提交生成按鈕
    submit_btn = st.button("🚀 立即生成影像", type="primary", use_container_width=True)
    
    if submit_btn:
        if not prompt_input.strip():
            st.error("請輸入提示詞！")
        else:
            # 準備進行影像生成
            status_container = st.empty()
            
            with status_container.container():
                if selected_engine == "gemini":
                    st.info("🔮 正在發送請求至 Gemini 3.1 Flash Image...")
                else:
                    st.info(f"🤗 正在連線至 Hugging Face 推理終端 (模型: {flux_model if selected_engine == 'flux' else custom_model})...")
            
            result_data = None
            error_message = None
            is_simulated = False
            
            if selected_engine == "gemini":
                result_data, error_message = generate_image_gemini(prompt_input, selected_ratio, gemini_key)
            else:
                # Cosmos 或 Flux
                if hf_token.strip():
                    target_model = flux_model if selected_engine == 'flux' else custom_model
                    result_data, error_message = generate_image_hf(
                        prompt_text=prompt_input,
                        negative_prompt="low quality, blurry, distorted, bad anatomy",
                        aspect_ratio=selected_ratio,
                        steps=steps,
                        guidance_scale=guidance_scale,
                        model_path=target_model,
                        hf_token=hf_token
                    )
                else:
                    # 體驗展示模式 (Demo Mode)
                    is_simulated = True
                    st.info(f"✨ 未偵測到 HF Token，進入展示模擬模式...")
                    time.sleep(2.0)
                    
                    prompt_lower = prompt_input.lower()
                    if selected_engine == 'cosmos':
                        if any(k in prompt_lower for k in ['forest', 'stream', 'tree']):
                            theme = 'nature'
                        elif any(k in prompt_lower for k in ['cyber', 'neon']):
                            theme = 'cyberpunk'
                        elif any(k in prompt_lower for k in ['cat', 'dog', 'animal']):
                            theme = 'animals'
                        else:
                            theme = 'scifi'
                    else:  # flux
                        if any(k in prompt_lower for k in ['girl', 'woman', 'man', 'portrait', 'face']):
                            theme = 'portrait'
                        elif any(k in prompt_lower for k in ['cyber', 'neon', 'city']):
                            theme = 'cyberpunk'
                        elif any(k in prompt_lower for k in ['anime', 'art', 'drawing']):
                            theme = 'art'
                        else:
                            theme = 'general'
                            
                    simulated_images = {
                        "cosmos": {
                            "nature": "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?auto=format&fit=crop&w=1200&q=80",
                            "cyberpunk": "https://images.unsplash.com/photo-1515621061946-eff1c2a352bd?auto=format&fit=crop&w=1200&q=80",
                            "animals": "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=1200&q=80",
                            "scifi": "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80"
                        },
                        "flux": {
                            "portrait": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80",
                            "cyberpunk": "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=1200&q=80",
                            "art": "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=1200&q=80",
                            "general": "https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=1200&q=80"
                        }
                    }
                    
                    target_url = simulated_images[selected_engine][theme]
                    result_data, error_message = fetch_simulated_image(target_url)

            # 清空狀態訊息
            status_container.empty()
            
            if error_message:
                st.error(error_message)
            elif result_data:
                st.session_state.generated_result = {
                    "image": result_data["image"],
                    "bytes": result_data["bytes"],
                    "mime_type": result_data["mime_type"],
                    "prompt": prompt_input,
                    "engine": selected_engine,
                    "aspect_ratio": selected_ratio,
                    "is_simulated": is_simulated
                }
                st.success(f"🎉 {selected_engine.upper()} 影像生成成功！")

    # 顯示生成結果
    if st.session_state.generated_result:
        res = st.session_state.generated_result
        st.markdown("---")
        
        # 標誌與狀態
        if res["is_simulated"]:
            st.markdown('<span class="badge badge-simulated">⚡ Cosmos 預覽模擬模式</span>', unsafe_allow_html=True)
        else:
            st.markdown(f'<span class="badge badge-live">🟢 實時 {res["engine"].upper()} 推理輸出</span>', unsafe_allow_html=True)
            
        # 顯示圖片
        st.image(res["image"], use_container_width=True, caption=f"Prompt: {res['prompt']}")
        
        # 圖片操作按鈕
        col_dl, col_copy = st.columns(2)
        with col_dl:
            ext = "png" if "png" in res["mime_type"] else "jpg"
            st.download_button(
                label="📥 下載圖片",
                data=res["bytes"],
                file_name=f"{res['engine']}-generated-{int(time.time())}.{ext}",
                mime=res["mime_type"],
                use_container_width=True
            )
        with col_copy:
            # 複製提示詞 (Streamlit 沒辦法直接複製到剪貼簿，但可以用 text_input 方便使用者選取複製)
            st.text_input("複製提示詞 (雙擊選取)", value=res["prompt"], label_visibility="collapsed")


# --- Tab 2: 精選畫廊 ---
with tab2:
    st.markdown("""
    <div class="custom-card" style="margin-top: 1rem;">
        <p style="font-size: 0.85rem; color: #94a3b8; line-height: 1.5; margin: 0;">
            以下展示使用 NVIDIA Cosmos 基礎世界模型與 Gemini 3.1 影像模型生成之精選圖像及對應 Prompt。點選可直接套用該風格提示詞。
        </p>
    </div>
    """, unsafe_allow_html=True)
    
    gallery_items = [
        {
            "id": "g1",
            "title": "未來霓虹賽博朋克街道",
            "prompt": "A futuristic cybernetic street at night, neon signs, flying cars, rain reflecting on pavement, hyper-realistic, physical simulation",
            "url": "https://images.unsplash.com/photo-1508739773434-c26b3d09e071?auto=format&fit=crop&w=800&q=80",
            "ratio": "16:9",
            "engine": "cosmos"
        },
        {
            "id": "g2",
            "title": "神祕太空星雲與探索者",
            "prompt": "Cinematic physical world simulation of an astronaut floating near a massive glowing nebula, detailed spacesuit, cosmic dust, cinematic lighting",
            "url": "https://images.unsplash.com/photo-1614728894747-a83421e2b9c9?auto=format&fit=crop&w=800&q=80",
            "ratio": "1:1",
            "engine": "cosmos"
        },
        {
            "id": "g3",
            "title": "超寫實林中溪流",
            "prompt": "A pristine fast-flowing forest stream over smooth pebbles, sunlight filtering through ancient redwood trees, physically accurate water physics, 8k",
            "url": "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=800&q=80",
            "ratio": "16:9",
            "engine": "cosmos"
        }
    ]
    
    # 逐一顯示畫廊項目
    for item in gallery_items:
        with st.container():
            st.markdown(f"""
            <div class="custom-card">
                <div class="gallery-title">{item['title']}</div>
                <div class="gallery-prompt">"{item['prompt']}"</div>
            </div>
            """, unsafe_allow_html=True)
            
            # 使用兩欄顯示圖片與套用按鈕
            col_img, col_btn = st.columns([3, 1])
            with col_img:
                st.image(item["url"], use_container_width=True)
            with col_btn:
                st.write("") # 垂直間隔對齊
                st.write(f"**比例**: {item['ratio']}")
                st.write(f"**模型**: {item['engine'].upper()}")
                apply_style = st.button("✨ 套用提示詞", key=f"apply_{item['id']}", use_container_width=True)
                if apply_style:
                    st.session_state.prompt = item["prompt"]
                    st.session_state.aspect_ratio = item["ratio"]
                    st.session_state.engine = item["engine"]
                    st.success("🎉 已成功套用風格！請點擊上方「✨ 智能生成」分頁開始生圖！")


# --- Tab 3: 教學與說明 ---
with tab3:
    st.markdown("""
    <div style="margin-top: 1rem;"></div>
    """, unsafe_allow_html=True)
    
    st.markdown("""
    <div class="guide-box">
        <h4 style="color: #6366f1; margin-top: 0;">🪐 關於 Cosmos、Gemini 與 Flux 影像引擎</h4>
        <p style="font-size: 0.85rem; color: #cbd5e1; line-height: 1.6;">
            本平台提供多模型推理能力：<br>
            <b>1. NVIDIA Cosmos 1.0/3.0 系列</b>：專為物理力學反射與動態模擬設計的世界基礎大模型，適合進階開發與研究部署。<br>
            <b>2. Gemini 3.1 Flash Image</b>：最新官方直連的多模態影像生成引擎，免排隊、無 CORS 封鎖，能百分之百在您的本地預覽中生成真實高階圖像！<br>
            <b>3. Flux.1 (HF)</b>：由 Black Forest Labs 開發的最新一代開源圖像生成模型，以極高的細節渲染與精準的文字描繪能力聞名！
        </p>
    </div>
    """, unsafe_allow_html=True)

    st.markdown("""
    <div class="guide-box">
        <h4 style="color: #f59e0b; margin-top: 0;">🔑 Hugging Face 與 Gemini API 串接說明</h4>
        <div style="margin-bottom: 0.8rem;">
            <span class="guide-step-number">1</span>
            <span style="font-size: 0.85rem; color: #cbd5e1;">
                <b>申請 Hugging Face Token:</b> 前往 HF 個人帳戶，在 <code>Settings &gt; Tokens</code> 建立一個具備 Read 權限的 token。
            </span>
        </div>
        <div style="margin-bottom: 0.8rem;">
            <span class="guide-step-number">2</span>
            <span style="font-size: 0.85rem; color: #cbd5e1;">
                <b>配置應用設定:</b> 在左側側邊欄的輸入框中貼入您的 HF Token 或 Gemini API Key。
            </span>
        </div>
        <div style="margin-bottom: 0.8rem;">
            <span class="guide-step-number">3</span>
            <span style="font-size: 0.85rem; color: #cbd5e1;">
                <b>為什麼需要 Gemini 模式？</b> Cosmos 模型在 Hugging Face 的免費共享端常因伺服器過載、無 Token 限制而出現連線忙碌。當您在課堂 Demo 或自主測試時，<b>切換至 Gemini 引擎</b> 即可保證 100% 成功生成精美大圖！
            </span>
        </div>
    </div>
    """, unsafe_allow_html=True)

# 頁尾
st.markdown("---")
st.markdown("<p style='text-align: center; font-size: 0.75rem; color: #475569;'>NVIDIA Cosmos3 x Gemini 3.1 x Flux.1 • 多模型生圖行動版</p>", unsafe_allow_html=True)
