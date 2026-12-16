/**
 * ホーム画面に出るアプリ名（日本語）を設定する。
 * app.json の "name" は Xcode のプロジェクト名などにも使われ、日本語だとビルドに失敗するため英数字にしている。
 * 画面に出る名前だけを、ここで日本語にする。ストアでの正式名称は各ストアの管理画面で設定する。
 */
const { withInfoPlist, withStringsXml, AndroidConfig } = require('expo/config-plugins');

module.exports = function withDisplayName(config, { name }) {
  config = withInfoPlist(config, (cfg) => {
    cfg.modResults.CFBundleDisplayName = name;
    return cfg;
  });
  config = withStringsXml(config, (cfg) => {
    cfg.modResults = AndroidConfig.Strings.setStringItem(
      [{ $: { name: 'app_name', translatable: 'false' }, _: name }],
      cfg.modResults,
    );
    return cfg;
  });
  return config;
};
