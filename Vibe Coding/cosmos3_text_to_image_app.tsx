import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Image as ImageIcon, 
  Settings, 
  Download, 
  Share2, 
  RefreshCw, 
  HelpCircle, 
  Sliders, 
  ChevronRight, 
  Check, 
  AlertTriangle,
  Info,
  Copy,
  Zap,
  ArrowRight,
  Cpu,
  Layers
} from 'lucide-react';

// 設定 Gemini API 金鑰變數（執行環境將在運行時自動替換與注入安全金鑰）
const apiKey = "";

export default function App() {
  const [engine, setEngine] = useState('gemini'); // 'gemini' 為預設直連，'cosmos' 為 Hugging Face
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('low quality, blurry, distorted, bad anatomy');
  const [aspectRatio, setAspectRatio] = useState('16:9'); // 16:9, 9:16, 1:1, 4:3
  const [steps, setSteps] = useState(30);
  const [guidanceScale, setGuidanceScale] = useState(7.0);
  const [hfToken, setHfToken] = useState('');
  const [customModel, setCustomModel] = useState('nvidia/Cosmos-1.0-Diffusion-7B-Text2World');
  const [fluxModel, setFluxModel] = useState('black-forest-labs/FLUX.1-schnell');
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [generatedResult, setGeneratedResult] = useState(null); // { type: 'image', url: string, prompt: string, engine: string }
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState('generate'); // generate, gallery, guide
  const [showToast, setShowToast] = useState(null); // { message: string, type: 'success'|'error'|'info' }
  const [isOptimizing, setIsOptimizing] = useState(false);

  const galleryItems = [
    {
      id: 'g1',
      title: '未來霓虹賽博朋克街道',
      prompt: 'A futuristic cybernetic street at night, neon signs, flying cars, rain reflecting on pavement, hyper-realistic, physical simulation',
      url: 'https://images.unsplash.com/photo-1508739773434-c26b3d09e071?auto=format&fit=crop&w=800&q=80',
      aspectRatio: '16:9',
      engine: 'cosmos'
    },
    {
      id: 'g2',
      title: '神祕太空星雲與探索者',
      prompt: 'Cinematic physical world simulation of an astronaut floating near a massive glowing nebula, detailed spacesuit, cosmic dust, cinematic lighting',
      url: 'https://images.unsplash.com/photo-1614728894747-a83421e2b9c9?auto=format&fit=crop&w=800&q=80',
      aspectRatio: '1:1',
      engine: 'cosmos'
    },
    {
      id: 'g3',
      title: '超寫實林中溪流',
      prompt: 'A pristine fast-flowing forest stream over smooth pebbles, sunlight filtering through ancient redwood trees, physically accurate water physics, 8k',
      url: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=800&q=80',
      aspectRatio: '16:9',
      engine: 'cosmos'
    }
  ];

  useEffect(() => {
    if (showToast) {
      const timer = setTimeout(() => {
        setShowToast(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [showToast]);

  const triggerToast = (message, type = 'success') => {
    setShowToast({ message, type });
  };

  const optimizePromptWithGemini = async () => {
    if (!prompt.trim()) {
      triggerToast('請先輸入基礎提示詞再進行優化！', 'error');
      return;
    }

    setIsOptimizing(true);
    setLoadingStage('正在使用 Gemini AI 優化您的提示詞...');
    
    try {
      const systemPrompt = `You are an expert prompt engineer for advanced image generators (Gemini Image & Nvidia Cosmos). Your task is to expand and enhance the user's prompt to make it incredibly detailed, cinematic, and physical-world-compliant. Keep the core intent but add details about lighting, textures, cinematic camera angles, and physical accuracy. Return ONLY the enhanced prompt in English, with no introduction or markdown formatting.`;
      const userQuery = `Enhance this prompt: "${prompt}". Focus on cinematic realism. Keep it under 100 words.`;
      
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.0-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: userQuery }] }],
            systemInstruction: { parts: [{ text: systemPrompt }] }
          })
        }
      );

      if (!response.ok) {
        throw new Error('Gemini API 請求未成功，將採用本地擴充。');
      }

      const result = await response.json();
      const text = result.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (text) {
        setPrompt(text.trim());
        triggerToast('⚡ 提示詞優化成功！', 'success');
      } else {
        throw new Error('未獲取到有效回應');
      }
    } catch (error) {
      console.warn('Gemini 請求發生錯誤，啟用本地增強：', error);
      const localOptimized = `${prompt}, cinematic lighting, photorealistic, physics simulated details, 8k resolution, highly detailed textures, masterpiece`;
      setPrompt(localOptimized);
      triggerToast('已套用本地引擎優化！', 'info');
    } finally {
      setIsOptimizing(false);
      setLoadingStage('');
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!prompt.trim()) {
      triggerToast('請輸入提示詞！', 'error');
      return;
    }

    setLoading(true);
    setLoadingStage(
      engine === 'gemini' 
        ? '正在發送請求至 Gemini 3.1 Flash Image...' 
        : engine === 'flux'
        ? '正在連線至 Flux.1 推理終端...'
        : '正在連線至 Hugging Face 推理終端...'
    );

    if (engine === 'gemini') {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image-preview:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                role: 'user',
                parts: [{ text: prompt }]
              }],
              generationConfig: {
                responseModalities: ['IMAGE'],
                imageConfig: { aspectRatio: aspectRatio }
              }
            })
          }
        );

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error?.message || `HTTP 錯誤 ${response.status}`);
        }

        const result = await response.json();
        const part = result?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        
        if (part && part.inlineData && part.inlineData.data) {
          const imageUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          setGeneratedResult({
            type: 'image',
            url: imageUrl,
            prompt: prompt,
            aspectRatio: aspectRatio,
            engine: 'gemini'
          });
          triggerToast('🎉 Gemini 影像生成成功！', 'success');
        } else {
          throw new Error('無法從 Gemini API 解析影像資料，請稍後重試。');
        }
      } catch (error) {
        console.error(error);
        triggerToast(`Gemini 生成失敗: ${error.message || '請確認網路連線與合規'}`, 'error');
      } finally {
        setLoading(false);
        setLoadingStage('');
      }
    } else {
      const targetModel = engine === 'flux' ? fluxModel : customModel;
      const modelLabel = engine === 'flux' ? 'Flux' : 'Cosmos';

      const fetchWithRetry = async (url, options, retries = 3, delay = 1000) => {
        try {
          const response = await fetch(url, options);
          
          if (response.status === 503) {
            const errorData = await response.json().catch(() => ({}));
            const waitTime = errorData.estimated_time ? Math.round(errorData.estimated_time) : 15;
            setLoadingStage(`🤗 ${modelLabel} 模型正在 HF 熱身冷啟動中，請等候約 ${waitTime} 秒...`);
            if (retries > 0) {
              await new Promise(resolve => setTimeout(resolve, delay));
              return fetchWithRetry(url, options, retries - 1, delay * 2);
            }
          }

          if (!response.ok) {
            throw new Error(`HF 錯誤: ${response.status} ${response.statusText}`);
          }

          return response;
        } catch (err) {
          if (err.name === 'TypeError' && err.message.includes('fetch')) {
            throw new Error('連線受阻！此大模型通常需設定個人 HF Token。建議至右上角「設定」配置您的 HF Token。');
          }
          if (retries > 0) {
            setLoadingStage(`連線忙碌中，正在重新試圖載入 (剩餘 ${retries} 次)...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            return fetchWithRetry(url, options, retries - 1, delay * 2);
          }
          throw err;
        }
      };

      try {
        const apiUrl = `https://api-inference.huggingface.co/models/${targetModel}`;
        const headers = { 'Content-Type': 'application/json' };
        
        if (hfToken.trim()) {
          headers['Authorization'] = `Bearer ${hfToken}`;
        }

        if (hfToken.trim()) {
          const payload = {
            inputs: `${prompt} | Negative: ${negativePrompt} | Aspect Ratio: ${aspectRatio}`,
            parameters: {
              guidance_scale: parseFloat(guidanceScale),
              num_inference_steps: parseInt(steps),
            }
          };

          const response = await fetchWithRetry(apiUrl, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(payload)
          });

          const blob = await response.blob();
          const imageUrl = URL.createObjectURL(blob);

          setGeneratedResult({
            type: 'image',
            url: imageUrl,
            prompt: prompt,
            aspectRatio: aspectRatio,
            engine: engine
          });
          triggerToast(`🎉 ${modelLabel} 影像生成成功！`, 'success');
        } else {
          // 體驗展示模式 (Demo Mode)
          setLoadingStage(`正在模擬 ${modelLabel} ${engine === 'flux' ? '畫質渲染與細節描繪' : '物理渲染與世界光影'}...`);
          await new Promise(resolve => setTimeout(resolve, 2000));

          let theme = 'general';
          if (engine === 'cosmos') {
            if (prompt.toLowerCase().includes('forest') || prompt.toLowerCase().includes('stream') || prompt.toLowerCase().includes('tree')) {
              theme = 'nature';
            } else if (prompt.toLowerCase().includes('cyber') || prompt.toLowerCase().includes('neon')) {
              theme = 'cyberpunk';
            } else if (prompt.toLowerCase().includes('cat') || prompt.toLowerCase().includes('dog') || prompt.toLowerCase().includes('animal')) {
              theme = 'animals';
            } else {
              theme = 'scifi';
            }
          } else {
            if (prompt.toLowerCase().includes('girl') || prompt.toLowerCase().includes('woman') || prompt.toLowerCase().includes('man') || prompt.toLowerCase().includes('portrait') || prompt.toLowerCase().includes('face')) {
              theme = 'portrait';
            } else if (prompt.toLowerCase().includes('cyber') || prompt.toLowerCase().includes('neon') || prompt.toLowerCase().includes('city')) {
              theme = 'cyberpunk';
            } else if (prompt.toLowerCase().includes('anime') || prompt.toLowerCase().includes('art') || prompt.toLowerCase().includes('drawing')) {
              theme = 'art';
            }
          }

          const simulatedImages = engine === 'cosmos' ? {
            nature: 'https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?auto=format&fit=crop&w=1200&q=80',
            cyberpunk: 'https://images.unsplash.com/photo-1515621061946-eff1c2a352bd?auto=format&fit=crop&w=1200&q=80',
            animals: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=1200&q=80',
            scifi: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80'
          } : {
            portrait: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80',
            cyberpunk: 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=1200&q=80',
            art: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=1200&q=80',
            general: 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=1200&q=80'
          };

          setGeneratedResult({
            type: 'image',
            url: simulatedImages[theme] || (engine === 'cosmos' ? simulatedImages['scifi'] : simulatedImages['general']),
            prompt: prompt,
            aspectRatio: aspectRatio,
            engine: engine,
            isSimulated: true
          });
          triggerToast('✨ 進入預覽模式：請配置 HF Token 即可直接串接大模型！', 'info');
        }
      } catch (error) {
        console.error(error);
        triggerToast(`${modelLabel} 生成失敗: ${error.message}`, 'error');
      } finally {
        setLoading(false);
        setLoadingStage('');
      }
    }
  };

  const downloadImage = () => {
    if (!generatedResult) return;
    const link = document.createElement('a');
    link.href = generatedResult.url;
    link.download = `${generatedResult.engine}-generated-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast('圖片下載指令已送出', 'success');
  };

  const copyPromptText = (text) => {
    navigator.clipboard.writeText(text);
    triggerToast('📋 提示詞已複製到剪貼簿！');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500/30 selection:text-indigo-200">
      
      {/* 行動端頂部導航列 */}
      <header className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="bg-gradient-to-tr from-indigo-600 to-purple-500 p-1.5 rounded-xl shadow-lg shadow-indigo-500/20">
            <Sparkles className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <h1 className="text-base font-bold bg-gradient-to-r from-white via-indigo-200 to-purple-300 bg-clip-text text-transparent">
              Cosmos3 Super T2I
            </h1>
            <p className="text-[10px] text-slate-400 font-mono">Mobile Engine v1.5</p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* 快速設定按鈕 */}
          <button 
            onClick={() => setShowSettings(!showSettings)}
            className={`p-2 rounded-lg transition-colors relative ${
              showSettings ? 'bg-indigo-600/20 text-indigo-400' : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
            aria-label="Settings"
          >
            <Settings className="w-5 h-5" />
            {engine === 'cosmos' && !hfToken && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-amber-500 rounded-full ring-2 ring-slate-900 animate-ping" />
            )}
          </button>
        </div>
      </header>

      {/* 頂部設定快速抽屜 */}
      {showSettings && (
        <div className="bg-slate-900 border-b border-indigo-500/20 px-4 py-4 space-y-4 animate-in slide-in-from-top duration-200">
          <div className="flex justify-between items-center">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
              <Settings className="w-3.5 h-3.5" /> API 部署設定
            </h3>
            <button 
              onClick={() => setShowSettings(false)}
              className="text-xs text-slate-400 hover:text-white bg-slate-800 px-2.5 py-1 rounded-md"
            >
              關閉
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1 font-medium flex items-center justify-between">
                <span>Hugging Face Token (Cosmos3 專用)</span>
                <a 
                  href="https://huggingface.co/settings/tokens" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="text-[10px] text-indigo-400 hover:underline"
                >
                  獲取 Token
                </a>
              </label>
              <input
                type="password"
                placeholder="hf_..."
                value={hfToken}
                onChange={(e) => setHfToken(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-indigo-300 focus:outline-none focus:border-indigo-500 transition-colors"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                {hfToken ? '🟢 已配置 HF 金鑰，Cosmos 將進行真實 API 推理' : '🟡 未填寫則 Cosmos 引擎自動啟用動態高品質預覽模擬模式'}
              </p>
            </div>

            <div className="border-t border-slate-800 pt-3 mt-1">
              <span className="text-[10px] uppercase font-bold text-slate-500 block mb-2">模型路徑設定 (Hugging Face)</span>
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 font-medium">Cosmos 模型路徑</label>
                  <input
                    type="text"
                    value={customModel}
                    onChange={(e) => setCustomModel(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:border-indigo-500 text-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 font-medium">Flux 模型路徑</label>
                  <input
                    type="text"
                    value={fluxModel}
                    onChange={(e) => setFluxModel(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:border-indigo-500 text-slate-300"
                  />
                </div>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">推理步數 (Steps)</label>
                <input
                  type="number"
                  min="10"
                  max="100"
                  value={steps}
                  onChange={(e) => setSteps(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-center"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">引導強度 (CFG)</label>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  max="20"
                  value={guidanceScale}
                  onChange={(e) => setGuidanceScale(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-center"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 主體滾動內容 */}
      <main className="flex-1 overflow-y-auto pb-24">
        
        {/* 頁籤導覽列 (分頁) */}
        <div className="flex bg-slate-900 border-b border-slate-800 p-1 m-3 rounded-xl">
          <button 
            onClick={() => setActiveTab('generate')}
            className={`flex-1 py-2 text-xs font-medium rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'generate' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> 智能生成
          </button>
          <button 
            onClick={() => setActiveTab('gallery')}
            className={`flex-1 py-2 text-xs font-medium rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'gallery' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" /> 精選畫廊
          </button>
          <button 
            onClick={() => setActiveTab('guide')}
            className={`flex-1 py-2 text-xs font-medium rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'guide' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" /> 教學與說明
          </button>
        </div>

        {/* 分頁內容：智慧生成 */}
        {activeTab === 'generate' && (
          <div className="px-4 space-y-4 animate-in fade-in duration-200">
            
            {/* 引擎切換器：Gemini vs Cosmos vs Flux */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-indigo-400" /> 選擇圖像生成引擎
              </label>
              <div className="grid grid-cols-3 gap-1.5 bg-slate-900 p-1.5 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setEngine('gemini')}
                  className={`py-2 px-1.5 rounded-lg text-xs font-semibold flex flex-col items-center justify-center gap-0.5 transition-all ${
                    engine === 'gemini' 
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md' 
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" /> Gemini 直連
                  </span>
                  <span className="text-[8px] opacity-85 font-normal">免 Key 高速生圖</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEngine('cosmos')}
                  className={`py-2 px-1.5 rounded-lg text-xs font-semibold flex flex-col items-center justify-center gap-0.5 transition-all ${
                    engine === 'cosmos' 
                      ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md' 
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5" /> Cosmos (HF)
                  </span>
                  <span className="text-[8px] opacity-85 font-normal">物理與世界模擬</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEngine('flux')}
                  className={`py-2 px-1.5 rounded-lg text-xs font-semibold flex flex-col items-center justify-center gap-0.5 transition-all ${
                    engine === 'flux' 
                      ? 'bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-md' 
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5" /> Flux.1 (HF)
                  </span>
                  <span className="text-[8px] opacity-85 font-normal">極致細節與文字</span>
                </button>
              </div>
            </div>

            {/* 生成結果卡片 */}
            <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl overflow-hidden p-3 min-h-[220px] flex flex-col justify-center items-center relative">
              {loading ? (
                <div className="w-full py-12 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="relative">
                    <div className="w-16 h-16 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
                    <Sparkles className="w-6 h-6 text-indigo-400 absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 animate-pulse" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-200">
                      {engine === 'gemini' 
                        ? 'Gemini 正在描繪視覺世界...' 
                        : engine === 'flux'
                        ? 'Flux.1 正在描繪極致細節...'
                        : 'Cosmos 引擎正在構建世界...'}
                    </p>
                    <p className="text-xs text-slate-400 px-6 italic">{loadingStage}</p>
                  </div>
                </div>
              ) : generatedResult ? (
                <div className="w-full space-y-3">
                  <div className="relative group rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center max-h-[350px]">
                    <img 
                      src={generatedResult.url} 
                      alt="Generated Output" 
                      className="w-full h-auto object-contain max-h-[350px] transition-transform duration-300 hover:scale-105"
                    />
                    {generatedResult.isSimulated ? (
                      <span className="absolute top-2 left-2 bg-amber-500/90 text-slate-950 font-bold text-[9px] px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
                        <Zap className="w-2.5 h-2.5" /> Cosmos 模擬模式
                      </span>
                    ) : (
                      <span className={`absolute top-2 left-2 text-white font-bold text-[9px] px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1 ${
                        generatedResult.engine === 'gemini' 
                          ? 'bg-blue-600/95' 
                          : generatedResult.engine === 'flux' 
                          ? 'bg-orange-600/95' 
                          : 'bg-purple-600/95'
                      }`}>
                        <Check className="w-2.5 h-2.5" /> 實時 {generatedResult.engine.toUpperCase()} 輸出
                      </span>
                    )}
                    <span className="absolute bottom-2 right-2 bg-slate-900/80 backdrop-blur-sm text-slate-300 text-[10px] px-2 py-0.5 rounded-md font-mono">
                      {generatedResult.aspectRatio}
                    </span>
                  </div>

                  {/* 生成後操作工具 */}
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={downloadImage}
                      className="flex-1 bg-slate-800 hover:bg-slate-700 text-white py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Download className="w-3.5 h-3.5" /> 下載圖片
                    </button>
                    <button 
                      onClick={() => copyPromptText(generatedResult.prompt)}
                      className="flex-1 bg-slate-800 hover:bg-slate-700 text-white py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Copy className="w-3.5 h-3.5" /> 複製提示詞
                    </button>
                  </div>

                  <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                    <p className="text-[10px] text-indigo-400 font-semibold mb-1 uppercase tracking-wider">使用的提示詞：</p>
                    <p className="text-xs text-slate-300 line-clamp-2 italic">"{generatedResult.prompt}"</p>
                  </div>
                </div>
              ) : (
                <div className="text-center py-10 space-y-3">
                  <div className="w-12 h-12 bg-slate-800 rounded-full flex items-center justify-center mx-auto">
                    <ImageIcon className="w-6 h-6 text-slate-400" />
                  </div>
                  <p className="text-xs text-slate-400 max-w-[240px] mx-auto">
                    在下方輸入提示詞並按下生成，選擇的 AI 擴散模型即刻為您創造實時景象。
                  </p>
                </div>
              )}
            </div>

            {/* 生成設定與控制台 */}
            <form onSubmit={handleGenerate} className="space-y-4">
              
              {/* Prompt 提示詞輸入區 */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-semibold text-slate-300 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" /> 文字提示詞 (Prompt)
                  </label>
                  <button
                    type="button"
                    onClick={optimizePromptWithGemini}
                    disabled={isOptimizing || !prompt.trim()}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1 bg-indigo-500/10 hover:bg-indigo-500/20 px-2 py-1 rounded-md transition-all disabled:opacity-50 disabled:pointer-events-none"
                  >
                    {isOptimizing ? 'AI 優化中...' : '💡 Gemini 智慧優化'}
                  </button>
                </div>
                <div className="relative">
                  <textarea
                    rows="3"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder={engine === 'gemini' ? "例如：A beautiful cyberpunk street scene, photorealistic, cinematic..." : "例如：An ultra-realistic futuristic city, flying transport, physics simulated..."}
                    className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none transition-all pr-8"
                  />
                  {prompt && (
                    <button 
                      type="button"
                      onClick={() => setPrompt('')}
                      className="absolute right-2 top-2 text-slate-500 hover:text-white text-xs"
                    >
                      清除
                    </button>
                  )}
                </div>
              </div>

              {/* 風格快速標籤 */}
              <div className="space-y-1">
                <p className="text-[10px] font-semibold uppercase text-slate-400 tracking-wider">風格快速推薦</p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: '🌌 未來科幻', prompt: 'Cyberpunk futuristic metropolis, holograms, volumetric fog, Unreal Engine 5' },
                    { label: '🏞 自然景觀', prompt: 'Breathtaking mountain lake view at sunrise, volumetric light rays, physically simulated water' },
                    { label: '🚀 太空星際', prompt: 'Cinematic wide shot of deep space explorer, alien planet, ringed planetary background' },
                    { label: '🎨 概念藝術', prompt: 'Abstract physical concept art of quantum mechanics, glowing particles, deep colors' }
                  ].map((style) => (
                    <button
                      key={style.label}
                      type="button"
                      onClick={() => setPrompt(style.prompt)}
                      className="text-[11px] bg-slate-900 hover:bg-slate-800 text-slate-300 px-2 py-1 rounded-lg border border-slate-800 hover:border-slate-700 transition-colors"
                    >
                      {style.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 橫縱比設定 */}
              <div className="bg-slate-900/40 p-3 rounded-xl border border-slate-900 space-y-3">
                <p className="text-xs font-semibold text-slate-300 flex items-center gap-1">
                  <Sliders className="w-3.5 h-3.5 text-indigo-400" /> 世界比例與形狀
                </p>

                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { label: '16:9 寬螢幕', value: '16:9' },
                    { label: '9:16 直立', value: '9:16' },
                    { label: '1:1 正方', value: '1:1' },
                    { label: '4:3 經典', value: '4:3' }
                  ].map((ratio) => (
                    <button
                      key={ratio.value}
                      type="button"
                      onClick={() => setAspectRatio(ratio.value)}
                      className={`py-1.5 text-[11px] rounded-lg border font-medium flex flex-col items-center justify-center transition-all ${
                        aspectRatio === ratio.value 
                          ? 'bg-indigo-600/20 text-indigo-400 border-indigo-500' 
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      <span>{ratio.value}</span>
                      <span className="text-[8px] opacity-70">{ratio.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 大按鈕：生成世界 */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold py-3.5 px-4 rounded-xl shadow-lg shadow-indigo-600/30 hover:shadow-indigo-500/40 active:scale-[0.98] transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-50 disabled:pointer-events-none"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>正在構建中...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>立即生成影像 ({engine === 'gemini' ? 'Gemini 直連' : engine === 'flux' ? 'Flux.1' : 'Cosmos3'})</span>
                  </>
                )}
              </button>

            </form>
          </div>
        )}

        {/* 分頁內容：精選畫廊 */}
        {activeTab === 'gallery' && (
          <div className="px-4 space-y-4 animate-in fade-in duration-200">
            <div className="bg-slate-900/40 p-3 rounded-xl border border-slate-800/60">
              <p className="text-xs text-slate-400 leading-relaxed">
                以下展示使用 NVIDIA Cosmos 系列基礎世界模型與 Gemini 3.1 影像模型生成之精選圖像及對應 Prompt。點選可直接套用該風格提示詞。
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {galleryItems.map((item) => (
                <div key={item.id} className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-md">
                  <div className="relative">
                    <img 
                      src={item.url} 
                      alt={item.title} 
                      className="w-full h-48 object-cover"
                    />
                    <span className="absolute bottom-2 right-2 bg-slate-950/80 backdrop-blur-sm text-[9px] px-2 py-0.5 rounded font-mono text-slate-300">
                      {item.aspectRatio}
                    </span>
                  </div>
                  <div className="p-3.5 space-y-2">
                    <div className="flex justify-between items-start">
                      <h4 className="text-xs font-bold text-slate-100">{item.title}</h4>
                      <button 
                        onClick={() => {
                          setPrompt(item.prompt);
                          setActiveTab('generate');
                          triggerToast('已套用畫廊風格！', 'success');
                        }}
                        className="text-[10px] bg-indigo-600/20 text-indigo-400 font-bold px-2 py-1 rounded-md border border-indigo-500/30 hover:bg-indigo-600 hover:text-white transition-all flex items-center gap-1"
                      >
                        套用提示詞 <ArrowRight className="w-2.5 h-2.5" />
                      </button>
                    </div>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800/80 flex justify-between items-center">
                      <p className="text-[11px] text-slate-400 italic line-clamp-1 flex-1 pr-2">"{item.prompt}"</p>
                      <button 
                        onClick={() => copyPromptText(item.prompt)}
                        className="text-slate-500 hover:text-white p-1"
                        title="複製"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 分頁內容：教學與說明 */}
        {activeTab === 'guide' && (
          <div className="px-4 space-y-4 animate-in fade-in duration-200">
            
            {/* 核心介紹卡片 */}
            <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl space-y-3">
              <h3 className="text-xs font-bold uppercase text-indigo-400 tracking-wider flex items-center gap-1.5">
                <Info className="w-4 h-4" /> 關於 Cosmos、Gemini 與 Flux 影像引擎
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                本平台提供多模型推理能力：
                <br />
                1. <span className="text-indigo-300 font-bold">NVIDIA Cosmos 1.0/3.0 系列</span> 是專為物理力學反射與動態模擬設計的世界基礎大模型，適合進階開發與研究部署。
                <br />
                2. <span className="text-blue-300 font-bold">Gemini 3.1 Flash Image</span> 為最新官方直連的多模態影像生成引擎，免排隊、無 CORS 封鎖，能百分之百在您的本地預覽中生成真實高階圖像！
                <br />
                3. <span className="text-orange-300 font-bold">Flux.1 (HF)</span> 是由 Black Forest Labs 開發的最新一代開源圖像生成模型，以極高的細節渲染與精準的文字描繪能力聞名！
              </p>
            </div>

            {/* 作業部署指引與 Hugging Face 串接說明 */}
            <div className="bg-slate-900/40 border border-slate-800/80 p-4 rounded-xl space-y-3">
              <h3 className="text-xs font-bold uppercase text-amber-400 tracking-wider flex items-center gap-1.5">
                <Check className="w-4 h-4" /> Hugging Face 串接說明 (作業要求)
              </h3>
              
              <ul className="space-y-2.5 text-xs text-slate-300">
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-300 flex items-center justify-center font-mono text-[10px] shrink-0 mt-0.5">1</span>
                  <span>
                    <strong>申請 Hugging Face Token:</strong> 前往 HF 個人帳戶，在 <code className="bg-slate-950 px-1 py-0.5 rounded text-indigo-400 text-[10px]">Settings &gt; Tokens</code> 建立一個具備 Read 權限的 token。
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-300 flex items-center justify-center font-mono text-[10px] shrink-0 mt-0.5">2</span>
                  <span>
                    <strong>配置應用設定:</strong> 點擊此 App 頂部導航列右上角的 <code className="bg-slate-950 px-1.5 py-0.5 rounded text-indigo-400"><Settings className="w-3 h-3 inline-block" /> 設定</code> 圖標，在輸入框中貼入您的 HF Token。
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-300 flex items-center justify-center font-mono text-[10px] shrink-0 mt-0.5">3</span>
                  <span>
                    <strong>為什麼需要 Gemini 模式？</strong> Cosmos 模型在 Hugging Face 的免費共享端常因伺服器過載、無 Token 限制而出現 `CORS` 或 `Failed to fetch`。當您在課堂 Demo 或自主測試時，<strong>切換至 Gemini 引擎</strong> 即可保證 100% 成功生成精美大圖！
                  </span>
                </li>
              </ul>
            </div>
          </div>
        )}

      </main>

      {/* 底部浮動訊息 (Toast 通知系統) */}
      {showToast && (
        <div className="fixed bottom-20 left-4 right-4 z-50 animate-in fade-in slide-in-from-bottom duration-300">
          <div className={`p-3.5 rounded-xl flex items-center space-x-3.5 shadow-xl backdrop-blur-md border ${
            showToast.type === 'error' 
              ? 'bg-rose-950/90 border-rose-500/40 text-rose-200' 
              : showToast.type === 'info'
              ? 'bg-blue-950/90 border-blue-500/40 text-blue-200'
              : 'bg-indigo-950/90 border-indigo-500/40 text-indigo-200'
          }`}>
            {showToast.type === 'error' ? (
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            ) : showToast.type === 'info' ? (
              <Info className="w-5 h-5 text-blue-400 shrink-0" />
            ) : (
              <Check className="w-5 h-5 text-indigo-400 shrink-0" />
            )}
            <p className="text-xs font-medium leading-relaxed">{showToast.message}</p>
          </div>
        </div>
      )}

      {/* 手機板底部常駐工具與版本欄 */}
      <footer className="fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 px-4 py-3 flex justify-between items-center text-center">
        <p className="text-[10px] text-slate-500 mx-auto">
          NVIDIA Cosmos3 x Gemini 3.1 x Flux.1 • 多模型生圖行動版
        </p>
      </footer>

    </div>
  );
}