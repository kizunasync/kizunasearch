import React, { useState } from 'react'
import { Button, FlatList, Text, TextInput, View } from 'react-native'

export default function ProductsExpo({ supabase }) {
  const [query, setQuery] = useState('headphones')
  const [hits, setHits] = useState(null)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)

  async function search() {
    if (loading || !query.trim()) return

    setLoading(true)
    setFailed(false)
    setHits(null)

    try {
      const { data, error } = await supabase.rpc('kizunasearch_products', {
        q: query.trim(),
      })

      if (error) throw error

      setHits(data)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }

  return (
    <View style={{ flex: 1, padding: 20, gap: 12 }}>
      <TextInput
        accessibilityLabel="Product"
        value={query}
        onChangeText={setQuery}
        maxLength={80}
        editable={!loading}
        returnKeyType="search"
        onSubmitEditing={search}
        style={{ borderWidth: 1, padding: 12 }}
      />
      <Button
        title={loading ? 'Searching…' : 'Search'}
        onPress={search}
        disabled={loading || !query.trim()}
      />
      {failed && <Text accessibilityRole="alert">Search failed. Try again.</Text>}
      <FlatList
        data={hits ?? []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <Text>{item.fields.name ?? item.id}</Text>}
        ListEmptyComponent={
          hits && !loading && !failed ? (
            <Text>Try a different product name.</Text>
          ) : null
        }
      />
    </View>
  )
}
