import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet, View, Text, FlatList, Image, TextInput,
  TouchableOpacity, ActivityIndicator, Dimensions, SafeAreaView
} from 'react-native';
import { WebView } from 'react-native-webview'; // Importação do WebView
import { Audio } from 'expo-av';

const { width } = Dimensions.get('window');

const GIST_SERIES = "https://gist.githubusercontent.com/Gabrar/7ae5c89741e260f9c42b58618d27bf94/raw/gistfile1.txt";
const GIST_FILMES = "https://gist.githubusercontent.com/Gabrar/15c890c7b565febbc73d5d32a0552d02/raw/gistfile1.txt";

interface MediaItem {
  id: string;
  title: string;
  fullTitle: string;
  logo: string;
  genre: string;
  uri: string;
  seasonName: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'SERIES' | 'FILMES'>('SERIES');
  const [allData, setAllData] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVideo, setSelectedVideo] = useState<MediaItem | null>(null);
  const [searchText, setSearchText] = useState('');
  
  const [currentGenre, setCurrentGenre] = useState<string | null>(null);
  const [currentMedia, setCurrentMedia] = useState<string | null>(null);
  const [currentSeason, setCurrentSeason] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
          staysActiveInBackground: false,
        });
      } catch (e) { console.log(e); }
    })();
    carregarDados();
  }, [activeTab]);

  async function carregarDados() {
    try {
      setLoading(true);
      const url = activeTab === 'SERIES' ? GIST_SERIES : GIST_FILMES;
      const response = await fetch(`${url}?t=${Date.now()}`); 
      const content = await response.text();
      const lines = content.split('\n');
      const parsed: MediaItem[] = [];
      
      let tempLogo = '';
      let tempGenre = 'Geral';
      let tempTitle = '';
      let tempFullTitle = '';

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.includes('tvg-logo=')) {
          const m = line.match(/tvg-logo="(.*?)"/);
          if (m) tempLogo = m[1];
        }
        if (line.includes('group-title=')) {
          const m = line.match(/group-title="(.*?)"/); 
          if (m) {
            const rawGroup = m[1];
            if (rawGroup.includes('|')) {
              tempGenre = rawGroup.split('|')[0].trim();
              tempTitle = rawGroup.split('|')[1].trim();
            } else {
              tempGenre = "Geral";
              tempTitle = rawGroup.trim();
            }
          }
          tempFullTitle = line.split('"').pop()?.trim() || "";
        }
        if (line.startsWith('http')) {
          if (tempTitle) {
            const seasonMatch = tempFullTitle.match(/(Temporada\s?\d+|S\d+)/i);
            const seasonName = seasonMatch ? seasonMatch[0].toUpperCase() : "1ª TEMPORADA";
            parsed.push({
              id: Math.random().toString(36).substr(2, 9),
              title: tempTitle,
              fullTitle: tempFullTitle,
              logo: tempLogo || 'https://via.placeholder.com/150x225',
              genre: tempGenre,
              uri: line,
              seasonName: seasonName
            });
          }
          tempTitle = ''; tempGenre = 'Geral'; tempLogo = '';
        }
      }
      setAllData(parsed);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  }

  const genresList = useMemo(() => [...new Set(allData.map(i => i.genre))].sort(), [allData]);

  const displayData = useMemo(() => {
    let filtered = allData;
    if (searchText) {
      filtered = allData.filter(i => i.title.toLowerCase().includes(searchText.toLowerCase()));
    } else if (currentGenre) {
      filtered = allData.filter(i => i.genre === currentGenre);
    } else return [];

    const unique: MediaItem[] = [];
    const map = new Map();
    for (const item of filtered) {
      if (!map.has(item.title)) {
        map.set(item.title, true);
        unique.push(item);
      }
    }
    return unique;
  }, [allData, currentGenre, searchText]);

  const seasonsList = useMemo(() => {
    if (!currentMedia) return [];
    const serieData = allData.filter(i => i.title === currentMedia);
    return [...new Set(serieData.map(i => i.seasonName))].sort();
  }, [allData, currentMedia]);

  if (loading) return <View style={styles.centered}><ActivityIndicator size="large" color="#E50914" /></View>;

  return (
    <SafeAreaView style={styles.container}>
      {/* NOVO PLAYER USANDO WEBVIEW PARA SUPORTE A LEGENDAS NO IPHONE */}
      <View style={styles.playerContainer}>
        {selectedVideo ? (
          <WebView
            key={selectedVideo.uri}
            originWhitelist={['*']}
            allowsInlineMediaPlayback={true}
            mediaPlaybackRequiresUserAction={false}
            allowsFullscreenVideo={true}
            style={styles.full}
            source={{
              html: `
                <html>
                <head>
                  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
                  <style>
                    body { margin: 0; padding: 0; background: black; display: flex; align-items: center; justify-content: center; height: 100vh; }
                    video { width: 100%; height: auto; max-height: 100%; }
                  </style>
                </head>
                <body>
                  <video id="videoPlayer" controls autoplay playsinline>
                    <source src="${selectedVideo.uri}" type="application/x-mpegURL">
                    </video>
                </body>
                </html>
              `,
              baseUrl: 'https://fireforce.biz/' 
            }}
          />
        ) : (
          <View style={styles.centered}><Text style={{ color: '#444' }}>Selecione um título</Text></View>
        )}
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Pesquisar..."
          placeholderTextColor="#888"
          value={searchText}
          onChangeText={(t) => {
            setSearchText(t);
            if(t) { setCurrentGenre(null); setCurrentMedia(null); setCurrentSeason(null); }
          }}
        />
      </View>

      {(currentGenre || currentMedia || currentSeason) && !searchText && (
        <TouchableOpacity style={styles.backButton} onPress={() => {
          if (currentSeason) setCurrentSeason(null);
          else if (currentMedia) setCurrentMedia(null);
          else if (currentGenre) setCurrentGenre(null);
        }}>
          <Text style={styles.backText}>⬅ VOLTAR</Text>
        </TouchableOpacity>
      )}

      <View style={{ flex: 1 }}>
        {!currentGenre && !searchText && !currentMedia ? (
          <FlatList data={genresList} renderItem={({ item }) => (
            <TouchableOpacity style={styles.genreRow} onPress={() => setCurrentGenre(item)}>
              <Text style={styles.genreText}>{item}</Text>
              <Text style={{ color: '#E50914' }}>❯</Text>
            </TouchableOpacity>
          )} />
        ) : !currentMedia ? (
          <FlatList key="grid" data={displayData} numColumns={3} columnWrapperStyle={styles.columnWrapper} renderItem={({ item }) => (
            <TouchableOpacity style={styles.mediaCard} onPress={() => {
                setCurrentMedia(item.title);
                if (activeTab === 'FILMES') setSelectedVideo(item);
            }}>
              <View style={styles.imageContainer}>
                <Image source={{ uri: item.logo }} style={styles.cardImg} resizeMode="stretch" />
              </View>
              <Text numberOfLines={2} style={styles.cardTitle}>{item.title}</Text>
            </TouchableOpacity>
          )} />
        ) : activeTab === 'SERIES' && !currentSeason ? (
          <FlatList data={seasonsList} renderItem={({ item }) => (
            <TouchableOpacity style={styles.row} onPress={() => setCurrentSeason(item)}>
              <Text style={styles.rowText}>{item}</Text>
              <Text style={{ color: '#E50914' }}>Ver episódios ❯</Text>
            </TouchableOpacity>
          )} />
        ) : (
          <FlatList 
            data={allData.filter(i => i.title === currentMedia && (activeTab === 'FILMES' || i.seasonName === currentSeason))} 
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.row} onPress={() => setSelectedVideo(item)}>
                <Text style={styles.rowText}>{item.fullTitle}</Text>
                <Text style={{ color: '#E50914' }}>▶</Text>
              </TouchableOpacity>
            )} 
          />
        )}
      </View>

      <View style={styles.tabBar}>
        <TouchableOpacity style={[styles.tabItem, activeTab === 'SERIES' && styles.tabActive]} onPress={() => setActiveTab('SERIES')}>
          <Text style={[styles.tabText, activeTab === 'SERIES' && styles.tabTextActive]}>Séries</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tabItem, activeTab === 'FILMES' && styles.tabActive]} onPress={() => setActiveTab('FILMES')}>
          <Text style={[styles.tabText, activeTab === 'FILMES' && styles.tabTextActive]}>Filmes</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  playerContainer: { width: '100%', height: 230, backgroundColor: '#050505' },
  full: { flex: 1 },
  searchContainer: { padding: 10 },
  searchInput: { backgroundColor: '#111', color: '#fff', padding: 10, borderRadius: 5, borderWidth: 1, borderColor: '#333' },
  backButton: { backgroundColor: '#E50914', padding: 10, margin: 10, borderRadius: 5 },
  backText: { color: '#fff', textAlign: 'center', fontWeight: 'bold' },
  genreRow: { flexDirection: 'row', padding: 20, borderBottomWidth: 1, borderBottomColor: '#111', justifyContent: 'space-between' },
  genreText: { color: '#fff', fontSize: 18 },
  columnWrapper: { justifyContent: 'flex-start', paddingHorizontal: 5 },
  mediaCard: { width: (width / 3) - 15, margin: 5, marginBottom: 15 },
  imageContainer: { width: '100%', height: 160, borderRadius: 5, overflow: 'hidden', backgroundColor: '#111' },
  cardImg: { width: '100%', height: '100%' },
  cardTitle: { color: '#fff', fontSize: 10, textAlign: 'center', marginTop: 5 },
  row: { flexDirection: 'row', padding: 18, borderBottomWidth: 1, borderBottomColor: '#222', justifyContent: 'space-between', alignItems: 'center' },
  rowText: { color: '#fff', flex: 1, fontSize: 15 },
  tabBar: { flexDirection: 'row', height: 60, backgroundColor: '#050505', borderTopWidth: 1, borderTopColor: '#222' },
  tabItem: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  tabActive: { borderBottomWidth: 3, borderBottomColor: '#E50914' },
  tabText: { color: '#555', fontWeight: 'bold' },
  tabTextActive: { color: '#fff' }
});