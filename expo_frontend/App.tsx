import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, AppState, Dimensions, SafeAreaView, ActivityIndicator } from 'react-native';
import axios from 'axios';
import { SVGRenderer, SkiaChart } from '@wuba/react-native-echarts';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, LegendComponent, DataZoomComponent } from 'echarts/components';

// 注册 ECharts 组件
echarts.use([SVGRenderer, LineChart, GridComponent, TooltipComponent, LegendComponent, DataZoomComponent]);

// API 地址 (根据实际后端部署地址修改)
const API_BASE_URL = 'http://192.168.1.100:8000'; 

const INDICES = [
  { name: '上证指数', symbol: 'sh000001' },
  { name: '中证100', symbol: 'sz399903' },
  { name: '深证综指', symbol: 'sz399001' }
];

export default function App() {
  const [selectedIndex, setSelectedIndex] = useState(INDICES[0]);
  const [chartData, setChartData] = useState(null);
  const [loading, setLoading] = useState(false);
  const appState = useRef(AppState.currentState);
  const chartRef = useRef(null);

  const fetchMarketData = async (symbol) => {
    try {
      setLoading(true);
      // 禁止本地缓存，每次添加时间戳
      const response = await axios.get(`${API_BASE_URL}/api/market_data/${symbol}?t=${Date.now()}`, {
        headers: { 'Cache-Control': 'no-cache' }
      });
      setChartData(response.data.data);
    } catch (error) {
      console.error('Error fetching market data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // 初始化或切换指数时拉取数据
    fetchMarketData(selectedIndex.symbol);
  }, [selectedIndex]);

  useEffect(() => {
    // 监听 APP 前后台切换，从后台进入前台时立刻刷新
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        fetchMarketData(selectedIndex.symbol);
      }
      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, [selectedIndex]);

  useEffect(() => {
    // 渲染图表
    if (chartRef.current && chartData) {
      let chart;
      if (chartRef.current) {
        chart = echarts.getInstanceByDom(chartRef.current) || echarts.init(chartRef.current, 'light', {
          renderer: 'svg',
          width: Dimensions.get('window').width,
          height: Dimensions.get('window').height - 150
        });
        
        const times = chartData.index.map(item => item.time);
        const prices = chartData.index.map(item => item.price);
        
        // 为了对齐时间轴，我们将广度数据映射到相同的时间序列中
        // 在实际业务中可能需要通过时间戳进行精准对齐
        const pct10 = chartData.high_percentages.map(item => item.high_10_pct);
        const pct20 = chartData.high_percentages.map(item => item.high_20_pct);
        const pct60 = chartData.high_percentages.map(item => item.high_60_pct);

        const option = {
          tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'cross' }
          },
          legend: {
            data: ['指数价格', '10日新高%', '20日新高%', '60日新高%'],
            top: 10
          },
          grid: {
            left: '3%',
            right: '3%',
            bottom: '10%',
            containLabel: true
          },
          xAxis: {
            type: 'category',
            data: times,
            boundaryGap: false
          },
          yAxis: [
            {
              type: 'value',
              name: '指数价格',
              scale: true, // 脱离0值比例，避免图表成直线
              splitLine: { show: false }
            },
            {
              type: 'value',
              name: '新高占比(%)',
              position: 'right',
              scale: true,
              axisLabel: { formatter: '{value} %' },
              splitLine: { show: false }
            }
          ],
          series: [
            {
              name: '指数价格',
              type: 'line',
              yAxisIndex: 0, // 主轴
              data: prices,
              smooth: true,
              showSymbol: false,
              itemStyle: { color: '#c23531' }
            },
            {
              name: '10日新高%',
              type: 'line',
              yAxisIndex: 1, // 副轴
              data: pct10,
              smooth: true,
              showSymbol: false,
              itemStyle: { color: '#2f4554' }
            },
            {
              name: '20日新高%',
              type: 'line',
              yAxisIndex: 1, // 副轴
              data: pct20,
              smooth: true,
              showSymbol: false,
              itemStyle: { color: '#61a0a8' }
            },
            {
              name: '60日新高%',
              type: 'line',
              yAxisIndex: 1, // 副轴
              data: pct60,
              smooth: true,
              showSymbol: false,
              itemStyle: { color: '#d48265' }
            }
          ]
        };

        chart.setOption(option);
      }
    }
  }, [chartData]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        {INDICES.map((item) => (
          <TouchableOpacity
            key={item.symbol}
            style={[styles.tab, selectedIndex.symbol === item.symbol && styles.activeTab]}
            onPress={() => setSelectedIndex(item)}
          >
            <Text style={[styles.tabText, selectedIndex.symbol === item.symbol && styles.activeTabText]}>
              {item.name}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.chartContainer}>
        {loading && !chartData && <ActivityIndicator size="large" color="#c23531" style={styles.loader} />}
        <SkiaChart ref={chartRef} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee'
  },
  tab: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#f5f5f5'
  },
  activeTab: {
    backgroundColor: '#c23531'
  },
  tabText: {
    fontSize: 14,
    color: '#333'
  },
  activeTabText: {
    color: '#fff',
    fontWeight: 'bold'
  },
  chartContainer: {
    flex: 1,
    position: 'relative'
  },
  loader: {
    position: 'absolute',
    top: '40%',
    left: '50%',
    marginLeft: -18,
    zIndex: 10
  }
});
