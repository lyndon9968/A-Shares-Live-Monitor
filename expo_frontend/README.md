# React Native (Expo) Frontend Setup

Run the following commands to initialize and start the frontend project:

```bash
# 1. 初始化 Expo 项目 (TypeScript 模板)
npx create-expo-app my-stock-monitor -t expo-template-blank-typescript

# 2. 进入项目目录
cd my-stock-monitor

# 3. 安装网络请求和 Echarts 核心库
npm install axios echarts

# 4. 安装 react-native-echarts 及其依赖
# 注意: @wuba/react-native-echarts 提供了在 RN 环境下的高性能渲染
npm install @wuba/react-native-echarts @shopify/react-native-skia react-native-svg

# 5. 用提供的 App.tsx 替换默认的 App.tsx
# 将生成的 expo_frontend/App.tsx 复制到当前目录

# 6. 启动项目
npx expo start
```
