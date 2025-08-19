import React, { useState, useEffect } from "react";
import "./App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import axios from "axios";
import { Button } from "./components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./components/ui/card";
import { Input } from "./components/ui/input";
import { Label } from "./components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./components/ui/select";
import { Badge } from "./components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "./components/ui/dialog";
import { Textarea } from "./components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { useToast } from "./hooks/use-toast";
import { Toaster } from "./components/ui/toaster";
import { 
  TrendingUp, 
  TrendingDown, 
  Bitcoin, 
  DollarSign, 
  Shield, 
  Users, 
  ArrowUpDown, 
  Plus,
  User,
  LogOut,
  Eye,
  MessageCircle
} from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';
const API = `${BACKEND_URL}/api`;

// Auth Context
const AuthContext = React.createContext();

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
  }, [token]);

  const login = (userData, userToken) => {
    setUser(userData);
    setToken(userToken);
    localStorage.setItem('token', userToken);
    axios.defaults.headers.common['Authorization'] = `Bearer ${userToken}`;
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('token');
    delete axios.defaults.headers.common['Authorization'];
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

const useAuth = () => React.useContext(AuthContext);

// Components
const Header = () => {
  const { user, logout } = useAuth();

  return (
    <header className="bg-white shadow-sm border-b">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-3">
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-2 rounded-lg">
              <Bitcoin className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">CryptoP2P</h1>
          </div>
          
          {user && (
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <User className="h-4 w-4" />
                <span className="text-sm font-medium">{user.username}</span>
              </div>
              <Button onClick={logout} variant="outline" size="sm">
                <LogOut className="h-4 w-4 mr-2" />
                Sair
              </Button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

const Hero = () => {
  return (
    <div className="relative bg-gradient-to-r from-slate-900 to-slate-700 py-16 px-4">
      <div 
        className="absolute inset-0 bg-cover bg-center opacity-10"
        style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1629339939445-cdd32879d583)' }}
      />
      <div className="relative max-w-7xl mx-auto text-center">
        <h1 className="text-4xl md:text-6xl font-bold text-white mb-6">
          Negocie Criptomoedas
          <span className="block text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">
            de Forma Segura
          </span>
        </h1>
        <p className="text-xl text-gray-300 mb-8 max-w-3xl mx-auto">
          Plataforma P2P para compra e venda de criptomoedas com sistema de escrow e máxima segurança
        </p>
        <div className="flex justify-center space-x-4">
          <div className="flex items-center text-white bg-black/20 px-4 py-2 rounded-lg">
            <Shield className="h-5 w-5 mr-2" />
            Sistema de Escrow
          </div>
          <div className="flex items-center text-white bg-black/20 px-4 py-2 rounded-lg">
            <Users className="h-5 w-5 mr-2" />
            Comunidade Verificada
          </div>
        </div>
      </div>
    </div>
  );
};

const CryptoPrices = () => {
  const [prices, setPrices] = useState({});

  useEffect(() => {
    const fetchPrices = async () => {
      try {
        const response = await axios.get(`${API}/crypto-prices`);
        setPrices(response.data);
      } catch (error) {
        console.error('Erro ao buscar preços:', error);
      }
    };

    fetchPrices();
    const interval = setInterval(fetchPrices, 30000); // Update every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const cryptoDisplayNames = {
    bitcoin: 'Bitcoin (BTC)',
    ethereum: 'Ethereum (ETH)',
    tether: 'Tether (USDT)',
    binancecoin: 'Binance Coin (BNB)',
    ripple: 'XRP (XRP)',
    cardano: 'Cardano (ADA)',
    dogecoin: 'Dogecoin (DOGE)',
    solana: 'Solana (SOL)',
    'matic-network': 'Polygon (MATIC)',
    litecoin: 'Litecoin (LTC)'
  };

  return (
    <div className="bg-gray-50 py-12">
      <div className="max-w-7xl mx-auto px-4">
        <h2 className="text-3xl font-bold text-center mb-8">Preços em Tempo Real</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {Object.entries(prices).map(([crypto, data]) => (
            <Card key={crypto} className="hover:shadow-lg transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-sm">{cryptoDisplayNames[crypto]}</h3>
                  {data.usd_24h_change > 0 ? (
                    <TrendingUp className="h-4 w-4 text-green-500" />
                  ) : (
                    <TrendingDown className="h-4 w-4 text-red-500" />
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-lg font-bold">${data.usd?.toLocaleString()}</p>
                  <p className="text-sm text-gray-600">R$ {data.brl?.toLocaleString()}</p>
                  <p className={`text-xs ${data.usd_24h_change > 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {data.usd_24h_change > 0 ? '+' : ''}{data.usd_24h_change?.toFixed(2)}%
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};

const AuthForm = ({ onAuth }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: ''
  });
  const { toast } = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const endpoint = isLogin ? 'login' : 'register';
      const response = await axios.post(`${API}/auth/${endpoint}`, formData);
      onAuth(response.data.user, response.data.token);
      toast({
        title: "Sucesso!",
        description: isLogin ? "Login realizado com sucesso" : "Conta criada com sucesso",
      });
    } catch (error) {
      toast({
        title: "Erro",
        description: error.response?.data?.detail || "Erro ao processar solicitação",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center">
            {isLogin ? 'Entrar' : 'Criar Conta'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  value={formData.username}
                  onChange={(e) => setFormData({...formData, username: e.target.value})}
                  required
                />
              </div>
            )}
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({...formData, email: e.target.value})}
                required
              />
            </div>
            <div>
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({...formData, password: e.target.value})}
                required
              />
            </div>
            <Button type="submit" className="w-full">
              {isLogin ? 'Entrar' : 'Criar Conta'}
            </Button>
          </form>
          <div className="mt-4 text-center">
            <Button
              variant="link"
              onClick={() => setIsLogin(!isLogin)}
            >
              {isLogin ? 'Não tem conta? Criar uma' : 'Já tem conta? Entrar'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

const CreateOfferDialog = ({ onOfferCreated }) => {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({
    crypto_symbol: '',
    amount: '',
    price_per_unit: '',
    offer_type: '',
    payment_methods: [],
    description: ''
  });
  const { toast } = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/offers`, {
        ...formData,
        amount: parseFloat(formData.amount),
        price_per_unit: parseFloat(formData.price_per_unit)
      });
      toast({
        title: "Sucesso!",
        description: "Oferta criada com sucesso",
      });
      setOpen(false);
      setFormData({
        crypto_symbol: '',
        amount: '',
        price_per_unit: '',
        offer_type: '',
        payment_methods: [],
        description: ''
      });
      onOfferCreated();
    } catch (error) {
      toast({
        title: "Erro",
        description: "Erro ao criar oferta",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700">
          <Plus className="h-4 w-4 mr-2" />
          Nova Oferta
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Criar Nova Oferta</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Criptomoeda</Label>
            <Select value={formData.crypto_symbol} onValueChange={(value) => setFormData({...formData, crypto_symbol: value})}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione a criptomoeda" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bitcoin">Bitcoin (BTC)</SelectItem>
                <SelectItem value="ethereum">Ethereum (ETH)</SelectItem>
                <SelectItem value="tether">Tether (USDT)</SelectItem>
                <SelectItem value="binancecoin">Binance Coin (BNB)</SelectItem>
                <SelectItem value="ripple">XRP (XRP)</SelectItem>
                <SelectItem value="cardano">Cardano (ADA)</SelectItem>
                <SelectItem value="dogecoin">Dogecoin (DOGE)</SelectItem>
                <SelectItem value="solana">Solana (SOL)</SelectItem>
                <SelectItem value="matic-network">Polygon (MATIC)</SelectItem>
                <SelectItem value="litecoin">Litecoin (LTC)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Quantidade</Label>
              <Input
                type="number"
                step="0.00000001"
                value={formData.amount}
                onChange={(e) => setFormData({...formData, amount: e.target.value})}
                required
              />
            </div>
            <div>
              <Label>Preço por Unidade (USD)</Label>
              <Input
                type="number"
                step="0.01"
                value={formData.price_per_unit}
                onChange={(e) => setFormData({...formData, price_per_unit: e.target.value})}
                required
              />
            </div>
          </div>

          <div>
            <Label>Tipo de Oferta</Label>
            <Select value={formData.offer_type} onValueChange={(value) => setFormData({...formData, offer_type: value})}>
              <SelectTrigger>
                <SelectValue placeholder="Comprar ou Vender" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="buy">Comprar</SelectItem>
                <SelectItem value="sell">Vender</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Descrição (opcional)</Label>
            <Textarea
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              placeholder="Informações adicionais sobre a oferta..."
            />
          </div>

          <Button type="submit" className="w-full">
            Criar Oferta
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const OffersList = ({ offers, onContactSeller }) => {
  return (
    <div className="space-y-4">
      {offers.map((offer) => (
        <Card key={offer.id} className="hover:shadow-lg transition-shadow">
          <CardContent className="p-6">
            <div className="flex justify-between items-start mb-4">
              <div>
                <div className="flex items-center space-x-2 mb-2">
                  <Badge variant={offer.offer_type === 'buy' ? 'default' : 'secondary'}>
                    {offer.offer_type === 'buy' ? 'COMPRA' : 'VENDA'}
                  </Badge>
                  <h3 className="font-semibold text-lg">{offer.crypto_symbol.toUpperCase()}</h3>
                </div>
                <p className="text-sm text-gray-600">Por: {offer.username}</p>
                <div className="flex items-center space-x-1 mt-1">
                  {[...Array(5)].map((_, i) => (
                    <span key={i} className={`text-sm ${i < Math.floor(offer.user_rating) ? 'text-yellow-400' : 'text-gray-300'}`}>
                      ★
                    </span>
                  ))}
                  <span className="text-sm text-gray-600">({offer.user_rating.toFixed(1)})</span>
                </div>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold">${offer.price_per_unit}</p>
                <p className="text-sm text-gray-600">Quantidade: {offer.amount}</p>
                <p className="text-sm font-semibold">Total: ${(offer.amount * offer.price_per_unit).toFixed(2)}</p>
              </div>
            </div>
            
            {offer.description && (
              <p className="text-gray-700 mb-4">{offer.description}</p>
            )}
            
            <div className="flex justify-between items-center">
              <div className="flex space-x-2">
                {offer.payment_methods.map((method) => (
                  <Badge key={method} variant="outline" className="text-xs">
                    {method.toUpperCase()}
                  </Badge>
                ))}
              </div>
              <Button onClick={() => onContactSeller(offer)} size="sm">
                <MessageCircle className="h-4 w-4 mr-2" />
                Negociar
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

const Dashboard = () => {
  const [offers, setOffers] = useState([]);
  const [myOffers, setMyOffers] = useState([]);
  const [myTransactions, setMyTransactions] = useState([]);
  const [filterCrypto, setFilterCrypto] = useState('');
  const [filterType, setFilterType] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    fetchOffers();
    fetchMyOffers();
    fetchMyTransactions();
  }, [filterCrypto, filterType]);

  const fetchOffers = async () => {
    try {
      const params = new URLSearchParams();
      if (filterCrypto) params.append('crypto_symbol', filterCrypto);
      if (filterType) params.append('offer_type', filterType);
      
      const response = await axios.get(`${API}/offers?${params}`);
      setOffers(response.data);
    } catch (error) {
      console.error('Erro ao buscar ofertas:', error);
    }
  };

  const fetchMyOffers = async () => {
    try {
      const response = await axios.get(`${API}/my-offers`);
      setMyOffers(response.data);
    } catch (error) {
      console.error('Erro ao buscar minhas ofertas:', error);
    }
  };

  const fetchMyTransactions = async () => {
    try {
      const response = await axios.get(`${API}/my-transactions`);
      setMyTransactions(response.data);
    } catch (error) {
      console.error('Erro ao buscar transações:', error);
    }
  };

  const handleContactSeller = (offer) => {
    toast({
      title: "Contato Iniciado",
      description: `Negociação iniciada para ${offer.crypto_symbol.toUpperCase()}. Em breve implementaremos o chat integrado.`,
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <CreateOfferDialog onOfferCreated={fetchOffers} />
      </div>

      <Tabs defaultValue="market" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="market">Mercado</TabsTrigger>
          <TabsTrigger value="my-offers">Minhas Ofertas</TabsTrigger>
          <TabsTrigger value="transactions">Transações</TabsTrigger>
        </TabsList>

        <TabsContent value="market" className="space-y-6">
          <div className="flex space-x-4">
            <Select value={filterCrypto} onValueChange={setFilterCrypto}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filtrar por crypto" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Todas</SelectItem>
                <SelectItem value="bitcoin">Bitcoin</SelectItem>
                <SelectItem value="ethereum">Ethereum</SelectItem>
                <SelectItem value="tether">Tether</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filtrar por tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Todos</SelectItem>
                <SelectItem value="buy">Compra</SelectItem>
                <SelectItem value="sell">Venda</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <OffersList offers={offers} onContactSeller={handleContactSeller} />
        </TabsContent>

        <TabsContent value="my-offers">
          <div className="space-y-4">
            {myOffers.map((offer) => (
              <Card key={offer.id}>
                <CardContent className="p-6">
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="flex items-center space-x-2 mb-2">
                        <Badge variant={offer.offer_type === 'buy' ? 'default' : 'secondary'}>
                          {offer.offer_type === 'buy' ? 'COMPRA' : 'VENDA'}
                        </Badge>
                        <h3 className="font-semibold">{offer.crypto_symbol.toUpperCase()}</h3>
                      </div>
                      <p>Quantidade: {offer.amount} | Preço: ${offer.price_per_unit}</p>
                    </div>
                    <Badge variant="outline">{offer.status}</Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="transactions">
          <div className="space-y-4">
            {myTransactions.map((transaction) => (
              <Card key={transaction.id}>
                <CardContent className="p-6">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-semibold">Transação #{transaction.id.slice(0, 8)}</p>
                      <p>Valor: ${transaction.total_value} | Quantidade: {transaction.amount}</p>
                    </div>
                    <Badge variant="outline">{transaction.status}</Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

const Home = () => {
  const { user, login } = useAuth();

  if (!user) {
    return <AuthForm onAuth={login} />;
  }

  return (
    <>
      <Header />
      <Hero />
      <CryptoPrices />
      <Dashboard />
    </>
  );
};

function App() {
  return (
    <AuthProvider>
      <div className="App">
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Home />} />
          </Routes>
        </BrowserRouter>
        <Toaster />
      </div>
    </AuthProvider>
  );
}

export default App;