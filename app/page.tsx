'use client';
import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Search, Camera, LogIn, LogOut, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const LoginPage = ({ onLogin }: { onLogin: (user: any) => void }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (isRegistering) {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) setError(error.message);
      else setError('¡Cuenta creada! Revisa tu email para confirmar.');
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message);
      else onLogin(data.user);
    }
    setLoading(false);
  };

  return (
    <Card className="max-w-md mx-auto mt-8">
      <CardHeader>
        <CardTitle>{isRegistering ? 'Crear cuenta' : 'Login to Baby Journey'}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Email</label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Password</label>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" />
          </div>
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <Button type="submit" className="w-full" disabled={loading}>
            <LogIn className="mr-2 h-4 w-4" />
            {loading ? 'Cargando...' : isRegistering ? 'Crear cuenta' : 'Login'}
          </Button>
          <button type="button" onClick={() => setIsRegistering(!isRegistering)} className="w-full text-sm text-blue-500 hover:underline">
            {isRegistering ? '¿Ya tienes cuenta? Inicia sesión' : '¿No tienes cuenta? Regístrate'}
          </button>
        </form>
      </CardContent>
    </Card>
  );
};

const PhotoGallery = ({ userId }: { userId: string }) => {
  const [photos, setPhotos] = useState<any[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(0);
  const [uploading, setUploading] = useState(false);

  const months = ['Newborn','1 Month','2 Months','3 Months','4 Months','5 Months','6 Months','7 Months','8 Months','9 Months','10 Months','11 Months','12 Months'];

  useEffect(() => {
    loadPhotos();
  }, [userId]);

  const loadPhotos = async () => {
    const { data } = await supabase.from('photos').select('*').eq('user_id', userId);
    if (data) setPhotos(data);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);

    const fileName = `${userId}/${Date.now()}-${file.name}`;
    const { data: uploadData, error: uploadError } = await supabase.storage.from('photos').upload(fileName, file);

    if (!uploadError) {
      const { data: { publicUrl } } = supabase.storage.from('photos').getPublicUrl(fileName);
      const { data } = await supabase.from('photos').insert({
        user_id: userId,
        url: publicUrl,
        month: selectedMonth,
        date: new Date().toLocaleDateString()
      }).select();
      if (data) setPhotos(prev => [...prev, data[0]]);
    }
    setUploading(false);
  };

  const removePhoto = async (photoId: number, photoUrl: string) => {
    const fileName = photoUrl.split('/photos/')[1];
    await supabase.storage.from('photos').remove([fileName]);
    await supabase.from('photos').delete().eq('id', photoId);
    setPhotos(prev => prev.filter(p => p.id !== photoId));
  };

  return (
    <Card className="mt-6">
      <CardHeader><CardTitle>Baby Photo Gallery</CardTitle></CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <select value={selectedMonth} onChange={(e) => setSelectedMonth(Number(e.target.value))} className="p-2 border rounded-md">
              {months.map((month, index) => <option key={index} value={index}>{month}</option>)}
            </select>
            <Button onClick={() => document.getElementById('photo-upload')?.click()} disabled={uploading}>
              <Camera className="mr-2 h-4 w-4" /> {uploading ? 'Subiendo...' : 'Add Photo'}
            </Button>
            <input id="photo-upload" type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {photos.filter(p => p.month === selectedMonth).map(photo => (
              <div key={photo.id} className="relative group">
                <img src={photo.url} alt={`Month ${photo.month}`} className="w-full h-48 object-cover rounded-lg" />
                <button onClick={() => removePhoto(photo.id, photo.url)} className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                  <X className="h-4 w-4" />
                </button>
                <p className="text-sm text-gray-500 mt-1">{photo.date}</p>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const BabyChecklistApp = () => {
  const [user, setUser] = useState<any>(null);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [loading, setLoading] = useState(true);

  const categories = {
    'Feeding Essentials': ['Bottles and nipples','Bottle brush and cleaning supplies','Breast pump (if breastfeeding)','Nursing pads','Nursing pillow','Burp cloths','Bibs','High chair','Baby spoons','Formula (if formula feeding)'],
    'Diapering': ['Diapers (newborn and size 1)','Wipes','Diaper rash cream','Changing pad','Diaper bag','Diaper pail','Portable changing mat'],
    'Clothing': ['Onesies (6-8)','Sleepers/pajamas (6-8)','Socks/booties','Hats','Mittens','Outerwear appropriate for season','Soft shoes','Gentle laundry detergent'],
    'Sleep': ['Crib or bassinet','Firm mattress','Waterproof mattress cover','Fitted sheets (2-3)','Sleep sacks/swaddles','Baby monitor','White noise machine','Pacifiers'],
    'Bath & Grooming': ['Baby bathtub','Baby wash and shampoo','Soft washcloths','Hooded towels','Baby lotion','Nail clippers','Soft brush/comb','Digital thermometer','Nasal aspirator'],
    'Health & Safety': ['First aid kit','Baby medication (approved by pediatrician)','Outlet covers','Cabinet locks','Baby gates','Car seat','Stroller','Baby carrier/wrap'],
    'Play & Development': ['Play mat','Age-appropriate toys','Books','Bouncer or swing','Teething toys','Mobile for crib']
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
      if (session?.user) loadChecklist(session.user.id);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) loadChecklist(session.user.id);
    });

    return () => subscription.unsubscribe();
  }, []);

  const loadChecklist = async (userId: string) => {
    const { data } = await supabase.from('checklist_items').select('*').eq('user_id', userId);
    if (data) {
      const checked: Record<string, boolean> = {};
      data.forEach((item: any) => { if (item.is_checked) checked[item.item_name] = true; });
      setCheckedItems(checked);
    }
  };

  const handleCheck = async (item: string) => {
    const newValue = !checkedItems[item];
    setCheckedItems(prev => ({ ...prev, [item]: newValue }));

    const { data: existing } = await supabase.from('checklist_items').select('*').eq('user_id', user.id).eq('item_name', item);

    if (existing && existing.length > 0) {
      await supabase.from('checklist_items').update({ is_checked: newValue }).eq('id', existing[0].id);
    } else {
      await supabase.from('checklist_items').insert({ user_id: user.id, item_name: item, is_checked: newValue });
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setCheckedItems({});
  };

  const filteredCategories = Object.entries(categories).reduce((acc: Record<string, string[]>, [category, items]) => {
    const filteredItems = items.filter(item => item.toLowerCase().includes(searchTerm.toLowerCase()));
    if (filteredItems.length > 0) acc[category] = filteredItems;
    return acc;
  }, {});

  if (loading) return <div className="flex justify-center mt-20 text-gray-500">Cargando...</div>;
  if (!user) return <LoginPage onLogin={setUser} />;

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Welcome, {user.email}</h1>
        <Button variant="outline" onClick={handleLogout}>
          <LogOut className="mr-2 h-4 w-4" /> Logout
        </Button>
      </div>
      <Card>
        <CardHeader><CardTitle>Baby Essentials Checklist</CardTitle></CardHeader>
        <CardContent>
          <div className="relative mb-6">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-500" />
            <input type="text" placeholder="Search items..." className="w-full pl-8 pr-4 py-2 border rounded-md" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2 mb-4">
            <button className={`px-3 py-1 rounded-full text-sm ${activeCategory === 'all' ? 'bg-blue-500 text-white' : 'bg-gray-200'}`} onClick={() => setActiveCategory('all')}>All</button>
            {Object.keys(categories).map(category => (
              <button key={category} className={`px-3 py-1 rounded-full text-sm ${activeCategory === category ? 'bg-blue-500 text-white' : 'bg-gray-200'}`} onClick={() => setActiveCategory(category)}>{category}</button>
            ))}
          </div>
          <div className="space-y-6">
            {Object.entries(filteredCategories).map(([category, items]) => (
              (activeCategory === 'all' || activeCategory === category) && (
                <div key={category} className="space-y-2">
                  <h3 className="font-semibold text-lg">{category}</h3>
                  {items.map(item => (
                    <div key={item} className="flex items-center space-x-2">
                      <Checkbox checked={checkedItems[item] || false} onCheckedChange={() => handleCheck(item)} />
                      <label className={`${checkedItems[item] ? 'line-through text-gray-500' : ''}`}>{item}</label>
                    </div>
                  ))}
                </div>
              )
            ))}
          </div>
        </CardContent>
      </Card>
      <PhotoGallery userId={user.id} />
    </div>
  );
};

export default BabyChecklistApp;
