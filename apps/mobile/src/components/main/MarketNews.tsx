import { StyleSheet } from "react-native";
import { WebView } from "react-native-webview";
import * as WebBrowser from "expo-web-browser";
import { Card, Label } from "../ui";
import { colors, radius } from "../../theme";

// Same TradingView news timeline the web app embeds.
const WIDGET = JSON.stringify({
  feedMode: "all_symbols",
  isTransparent: true,
  displayMode: "regular",
  width: "100%",
  height: "100%",
  colorTheme: "dark",
  locale: "en",
});

const HTML = `<!doctype html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>html,body{margin:0;height:100%;background:transparent}.tradingview-widget-container{height:100%}</style>
</head><body>
<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div>
<script type="text/javascript" src="https://s3.tradingview.com/external-embedding/embed-widget-timeline.js" async>${WIDGET}</script>
</div></body></html>`;

const HEIGHT = 480;

export function MarketNews() {
  // Articles open in the in-app browser instead of replacing the widget.
  const openExternal = (url: string) => {
    WebBrowser.openBrowserAsync(url).catch(() => {});
  };

  return (
    <Card>
      <Label>News</Label>
      <WebView
        style={styles.web}
        originWhitelist={["*"]}
        source={{ html: HTML, baseUrl: "https://www.tradingview.com" }}
        nestedScrollEnabled
        setSupportMultipleWindows={false}
        onOpenWindow={(e) => openExternal(e.nativeEvent.targetUrl)}
        onShouldStartLoadWithRequest={(req) => {
          if (req.isTopFrame === false || req.url === "about:blank" || req.url.startsWith("https://www.tradingview.com/")) {
            if (req.navigationType === "click") {
              openExternal(req.url);
              return false;
            }
            return true;
          }
          openExternal(req.url);
          return false;
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  web: { height: HEIGHT, backgroundColor: colors.subtle, borderRadius: radius.md },
});
